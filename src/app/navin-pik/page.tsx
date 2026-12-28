"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DayField, NumberField, SuggestField, TextField } from "@/components/fields";
import { Cover, DeleteButton, NotFound, useLeave } from "@/components/shell";
import { withQuery, type Query } from "@/components/with-query";
import { formatDay, isDay, today } from "@/lib/dates";
import { db, deleteCrop, keepData, saveRow, stamp } from "@/lib/db";
import { suggestions } from "@/lib/ledger";
import { CROPS } from "@/lib/lists";
import { parseNumber } from "@/lib/numbers";
import type { Crop } from "@/lib/types";

function CropFormPage({ id }: Query) {
  const data = useLiveQuery(async () => ({
    crop: id ? await db.crops.get(id) : undefined,
    names: (await db.crops.toArray()).map((c) => c.name),
    entryCount: id ? await db.entries.where("cropId").equals(id).count() : 0,
  }), [id]);
  if (!data) return null;
  if (id && !data.crop) return <NotFound what="पीक" />;
  return <CropForm crop={data.crop} names={data.names} entryCount={data.entryCount} />;
}

function CropForm({ crop, names, entryCount }: { crop?: Crop; names: string[]; entryCount: number }) {
  const router = useRouter();
  const leave = useLeave("/");
  const [name, setName] = useState(crop?.name ?? "");
  const [plot, setPlot] = useState(crop?.plot ?? "");
  const [plantedOn, setPlantedOn] = useState(crop?.plantedOn ?? today());
  const [acres, setAcres] = useState(crop?.acres?.toString() ?? "");
  const [plants, setPlants] = useState(crop?.plants?.toString() ?? "");
  const [tried, setTried] = useState(false);

  const errors = {
    name: name.trim() ? undefined : "पिकाचं नाव टाका",
    plantedOn: isDay(plantedOn) ? undefined : "लागवडीची तारीख टाका",
    acres: acres.trim() && parseNumber(acres) === null ? "फक्त आकडा टाका" : undefined,
    plants: plants.trim() && parseNumber(plants) === null ? "फक्त आकडा टाका" : undefined,
  };

  const write = async (endedOn: string | null) => {
    const row: Crop = {
      ...stamp(crop), name: name.trim(), plot: plot.trim(), plantedOn,
      acres: parseNumber(acres), plants: parseNumber(plants), endedOn,
    };
    await saveRow("crops", row);
    keepData();
    return row.id;
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const id = await write(crop?.endedOn ?? null);
    if (crop) leave();
    else router.replace(`/pik?id=${id}`);
  };

  return (
    <form onSubmit={save} noValidate style={{ display: "contents" }}>
      <Cover title={crop ? "पीक बदला" : "नवीन पीक"} back="/" />
      <main className="page pad">
        <SuggestField label="पीक" value={name} onChange={setName} options={suggestions(names, CROPS)} limit={10}
          placeholder="उदा. केळी" error={tried ? errors.name : undefined} />
        <DayField label="लागवडीची तारीख" value={plantedOn} onChange={setPlantedOn}
          hint={isDay(plantedOn) ? formatDay(plantedOn) : undefined} error={tried ? errors.plantedOn : undefined} />
        <TextField label="शेताचं नाव (हवं असेल तर)" value={plot} onChange={setPlot} placeholder="उदा. विहिरीजवळचं"
          hint="एकाच पिकाची दोन शेतं असतील तर हिशोब वेगळा राहतो." />
        <div className="pair">
          <NumberField label="एकर" value={acres} onChange={setAcres} error={tried ? errors.acres : undefined} />
          <NumberField label="खोडं / झाडं" value={plants} onChange={setPlants} error={tried ? errors.plants : undefined} />
        </div>
        {crop && (
          <>
            <button type="button" className="btn line wide"
              onClick={async () => {
                setTried(true);
                if (Object.values(errors).some(Boolean)) return;
                await write(crop.endedOn ? null : today());
                leave();
              }}>
              {crop.endedOn ? "पीक पुन्हा चालू करा" : "पीक संपलं"}
            </button>
            <DeleteButton label="पीक काढून टाका"
              warning={`${crop.name} आणि त्याच्या सगळ्या नोंदी (${entryCount}) कायमच्या जातील. परत आणता येणार नाहीत.`}
              onDelete={async () => { await deleteCrop(crop.id); router.replace("/"); }} />
          </>
        )}
      </main>
      <div className="dock"><button className="btn wide">सेव्ह करा</button></div>
    </form>
  );
}

export default withQuery(CropFormPage);
