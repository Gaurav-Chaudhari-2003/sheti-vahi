"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState, type FormEvent } from "react";
import { Chips, DayField, NoteField, NumberField, SuggestField, TextField } from "@/components/fields";
import { Icon } from "@/components/icons";
import { cropTitle } from "@/components/rows";
import { Cover, DeleteButton, NotFound, useLeave } from "@/components/shell";
import { withQuery, type Query } from "@/components/with-query";
import { dayHint, isDay, today } from "@/lib/dates";
import { db, deleteRow, keepData, newId, saveRow, stamp } from "@/lib/db";
import { emptyForm, formCost, formErrors, formTotal, fromForm, isLabour, isMaterial, toForm, type EntryForm } from "@/lib/entry-form";
import { dosePerPlant, suggestions } from "@/lib/ledger";
import { ITEMS, KINDS, REASONS, UNITS } from "@/lib/lists";
import { formatMoney, parseNumber } from "@/lib/numbers";
import type { Crop, Entry } from "@/lib/types";

function EntryPage({ id, pik }: Query) {
  const data = useLiveQuery(async () => ({
    crop: pik ? await db.crops.get(pik) : undefined,
    entry: id ? await db.entries.get(id) : undefined,
    all: await db.entries.toArray(),
  }), [id, pik]);
  if (!data) return null;
  if (!data.crop) return <NotFound what="पीक" />;
  if (id && !data.entry) return <NotFound what="नोंद" />;
  return <EntryEditor crop={data.crop} entry={data.entry} all={data.all} />;
}

const draftKey = (cropId: string) => `sheti-vahi:draft:${cropId}`;

/** A half-written entry survives a phone call or the app being closed. */
function readDraft(crop: Crop): EntryForm {
  const blank = emptyForm(today(), crop.plants);
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(crop.id)) ?? "null");
    return saved ? { ...blank, ...saved } : blank;
  } catch {
    return blank;
  }
}

function EntryEditor({ crop, entry, all }: { crop: Crop; entry?: Entry; all: Entry[] }) {
  const home = `/pik?id=${crop.id}`;
  const leave = useLeave(home);
  const [form, setForm] = useState<EntryForm>(() => (entry ? toForm(entry) : readDraft(crop)));
  const [touched, setTouched] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!entry && touched) localStorage.setItem(draftKey(crop.id), JSON.stringify(form));
  }, [entry, touched, form, crop.id]);

  const set = (change: Partial<EntryForm>) => {
    setTouched(true);
    setForm((f) => ({ ...f, ...change }));
  };
  const setBox = (id: string, change: Partial<EntryForm["extras"][number]>) =>
    set({ extras: form.extras.map((x) => (x.id === id ? { ...x, ...change } : x)) });

  const errors = formErrors(form);
  const shown = tried ? errors : {};
  const material = isMaterial(form.kind);
  const labour = isLabour(form.kind);

  const kinds = [...KINDS, ...suggestions(all.map((e) => e.kind), []).filter((k) => !KINDS.includes(k))];
  const boxNames = suggestions(all.flatMap((e) => e.extras.map((x) => x.label)), KINDS.filter((k) => !isMaterial(k)));
  const items = suggestions(all.filter((e) => e.kind === form.kind).map((e) => e.item), ITEMS[form.kind] ?? []);
  const [ownKind, setOwnKind] = useState(!kinds.includes(form.kind));

  const dose = dosePerPlant(parseNumber(form.qty), form.unit, parseNumber(form.plants));
  const worked = labour && !form.cost.trim() ? formCost(form) : 0;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    await saveRow("entries", {
      ...fromForm(form), ...stamp(entry), cropId: crop.id,
    });
    if (!entry) localStorage.removeItem(draftKey(crop.id));
    keepData();
    leave();
  };

  return (
    <form onSubmit={save} noValidate style={{ display: "contents" }}>
      <Cover title={entry ? "नोंद बदला" : "नवीन नोंद"} sub={cropTitle(crop)} back={home} />
      <main className="page pad">
        <DayField label="तारीख" value={form.date} onChange={(date) => set({ date })} error={shown.date}
          hint={isDay(form.date) ? dayHint(crop.plantedOn, form.date) : undefined} />

        <div className="field">
          <Chips label="कशाचा खर्च" options={[...kinds, "+ नवीन"]} value={ownKind ? "+ नवीन" : form.kind}
            onPick={(kind) => {
              const own = kind === "+ नवीन";
              setOwnKind(own);
              set({ kind: own ? "" : kind });
            }} />
          {ownKind && (
            <TextField label="नवीन प्रकाराचं नाव" value={form.kind} onChange={(kind) => set({ kind })}
              placeholder="उदा. ठिबक" error={shown.kind} hint="पुढच्या वेळी हे नाव यादीत दिसेल." />
          )}
        </div>

        {material && (
          <>
            <SuggestField label="काय दिलं" value={form.item} onChange={(item) => set({ item })} options={items}
              placeholder="निवडा किंवा टाइप करा" error={shown.item} />
            <NumberField label="एकूण किती" value={form.qty} onChange={(qty) => set({ qty })} error={shown.qty} />
            <Chips label="एकक" hideLabel options={UNITS} value={form.unit} onPick={(unit) => set({ unit })} />
            <NumberField label="किती खोडांना / झाडांना" value={form.plants} onChange={(plants) => set({ plants })}
              error={shown.plants} hint={dose ? `प्रत्येकाला ${dose}` : undefined} />
          </>
        )}

        {labour && (
          <div className="pair">
            <NumberField label="माणसं" value={form.workers} onChange={(workers) => set({ workers })} error={shown.workers} />
            <NumberField label="एकाची रोजी (₹)" value={form.wage} onChange={(wage) => set({ wage })} error={shown.wage} />
          </div>
        )}

        <SuggestField label="कशासाठी" value={form.reason} onChange={(reason) => set({ reason })}
          options={suggestions(all.filter((e) => e.kind === form.kind).map((e) => e.reason), material ? REASONS : [])} />
        <NoteField label="रिमार्क" value={form.remark} onChange={(remark) => set({ remark })} />
        <NumberField label="खर्च (₹)" value={form.cost} onChange={(cost) => set({ cost })} error={shown.cost}
          placeholder={worked ? String(worked) : undefined}
          hint={worked ? `माणसं × रोजी = ${formatMoney(worked)}` : undefined} />

        {form.extras.map((x, i) => (
          <section className="box" key={x.id} aria-label={`डबा ${i + 1}`}>
            <div className="box-head">
              <h2>डबा {i + 1}</h2>
              <button type="button" className="link-btn" onClick={() => set({ extras: form.extras.filter((b) => b.id !== x.id) })}>काढा</button>
            </div>
            <SuggestField label="नाव" value={x.label} onChange={(label) => setBox(x.id, { label })} options={boxNames} limit={6}
              placeholder="उदा. ट्रॅक्टर" />
            <TextField label="माहिती" value={x.note} onChange={(note) => setBox(x.id, { note })} />
            <NumberField label="रुपये (₹)" value={x.amount} onChange={(amount) => setBox(x.id, { amount })} error={shown[x.id]} />
          </section>
        ))}
        <button type="button" className="btn line wide"
          onClick={() => set({ extras: [...form.extras, { id: newId(), label: "", note: "", amount: "" }] })}>
          <Icon name="plus" />डबा जोडा
        </button>

        {entry && (
          <DeleteButton label="नोंद काढून टाका" warning="ही नोंद कायमची जाईल."
            onDelete={async () => { await deleteRow("entries", entry.id); leave(); }} />
        )}
      </main>
      <div className="dock">
        <div className="dock-total">
          <span>या नोंदीचा खर्च</span>
          <strong>{formatMoney(formTotal(form))}</strong>
        </div>
        <button className="btn">सेव्ह करा</button>
      </div>
    </form>
  );
}

export default withQuery(EntryPage);
