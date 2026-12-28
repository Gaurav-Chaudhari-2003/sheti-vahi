"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState, type FormEvent } from "react";
import { Chips, DayField, NoteField, NumberField, SuggestField } from "@/components/fields";
import { cropTitle } from "@/components/rows";
import { Cover, DeleteButton, NotFound, useLeave } from "@/components/shell";
import { withQuery, type Query } from "@/components/with-query";
import { dayHint, isDay, today } from "@/lib/dates";
import { db, deleteRow, keepData, saveRow, stamp } from "@/lib/db";
import { product, suggestions } from "@/lib/ledger";
import { SALE_ITEMS, SALE_UNITS } from "@/lib/lists";
import { formatMoney, parseNumber } from "@/lib/numbers";
import type { Crop, Sale } from "@/lib/types";

function SalePage({ id, pik }: Query) {
  const data = useLiveQuery(async () => ({
    crop: pik ? await db.crops.get(pik) : undefined,
    sale: id ? await db.sales.get(id) : undefined,
    names: (await db.sales.toArray()).map((s) => s.item),
  }), [id, pik]);
  if (!data) return null;
  if (!data.crop) return <NotFound what="पीक" />;
  if (id && !data.sale) return <NotFound what="विक्री" />;
  return <SaleForm crop={data.crop} sale={data.sale} names={data.names} />;
}

function SaleForm({ crop, sale, names }: { crop: Crop; sale?: Sale; names: string[] }) {
  const home = `/hishob?id=${crop.id}`;
  const leave = useLeave(home);
  const [date, setDate] = useState(sale?.date ?? today());
  const [item, setItem] = useState(sale?.item ?? "माल");
  const [qty, setQty] = useState(sale?.qty?.toString() ?? "");
  const [unit, setUnit] = useState(sale?.unit || "क्विंटल");
  const [rate, setRate] = useState(sale?.rate?.toString() ?? "");
  const [amount, setAmount] = useState(sale && sale.amount !== product(sale.qty, sale.rate) ? String(sale.amount) : "");
  const [remark, setRemark] = useState(sale?.remark ?? "");
  const [tried, setTried] = useState(false);

  const worked = product(parseNumber(qty), parseNumber(rate));
  const total = parseNumber(amount) ?? worked ?? 0;
  const wrong = (text: string) => (text.trim() && parseNumber(text) === null ? "फक्त आकडा टाका" : undefined);
  const errors = {
    date: isDay(date) ? undefined : "तारीख टाका",
    qty: wrong(qty),
    rate: wrong(rate),
    amount: wrong(amount) ?? (total > 0 ? undefined : "एकूण रक्कम टाका, किंवा वजन आणि भाव टाका"),
  };
  const shown: Partial<typeof errors> = tried ? errors : {};

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const quantity = parseNumber(qty);
    await saveRow("sales", {
      ...stamp(sale), cropId: crop.id, date, item: item.trim() || "माल", qty: quantity,
      unit: quantity === null ? "" : unit, rate: parseNumber(rate), amount: total, remark: remark.trim(),
    });
    keepData();
    leave();
  };

  return (
    <form onSubmit={save} noValidate style={{ display: "contents" }}>
      <Cover title={sale ? "विक्री बदला" : "माल विकला"} sub={cropTitle(crop)} back={home} />
      <main className="page pad">
        <DayField label="तारीख" value={date} onChange={setDate} error={shown.date}
          hint={isDay(date) ? dayHint(crop.plantedOn, date) : undefined} />
        <SuggestField label="काय विकलं" value={item} onChange={setItem} options={suggestions(names, SALE_ITEMS)} />
        <NumberField label="किती" value={qty} onChange={setQty} error={shown.qty} />
        <Chips label="एकक" hideLabel options={SALE_UNITS} value={unit} onPick={setUnit} />
        <NumberField label={`एका ${unit === "नग" ? "नगाचा" : `${unit}चा`} भाव (₹)`} value={rate} onChange={setRate} error={shown.rate} />
        <NumberField label="एकूण रक्कम (₹)" value={amount} onChange={setAmount} error={shown.amount}
          placeholder={worked ? String(worked) : undefined}
          hint={worked && !amount.trim() ? `वजन × भाव = ${formatMoney(worked)}` : "वजन माहीत नसेल तर फक्त रक्कम टाका."} />
        <NoteField label="रिमार्क" value={remark} onChange={setRemark} />
        {sale && (
          <DeleteButton label="विक्री काढून टाका" warning="ही विक्री कायमची जाईल."
            onDelete={async () => { await deleteRow("sales", sale.id); leave(); }} />
        )}
      </main>
      <div className="dock">
        <div className="dock-total"><span>मिळाले</span><strong>{formatMoney(total)}</strong></div>
        <button className="btn">सेव्ह करा</button>
      </div>
    </form>
  );
}

export default withQuery(SalePage);
