"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { TextField } from "@/components/fields";
import { EntryRow } from "@/components/rows";
import { Cover, TabBar } from "@/components/shell";
import { db } from "@/lib/db";
import { matches, newestFirst, totalCost } from "@/lib/ledger";
import { countEntries, formatMoney } from "@/lib/numbers";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("");
  const data = useLiveQuery(async () => ({
    crops: new Map((await db.crops.toArray()).map((c) => [c.id, c])),
    entries: await db.entries.toArray(),
  }));

  const asked = query.trim() !== "" || day !== "";
  const found = asked && data
    ? newestFirst(data.entries.filter((e) => {
        const crop = data.crops.get(e.cropId);
        return crop && (!day || e.date === day) && matches(e, `${crop.name} ${crop.plot}`, query);
      }))
    : [];

  return (
    <>
      <Cover title="शोधा" sub="कोणत्या दिवशी काय दिलं, किती लागले" />
      <main className="page">
        <div className="pad">
          <TextField label="काय शोधायचं" type="search" value={query} onChange={setQuery} placeholder="उदा. केळी युरिया" />
          <TextField label="तारीख" type="date" value={day} onChange={setDay} />
          {asked && (
            <button type="button" className="btn line" onClick={() => { setQuery(""); setDay(""); }}>शोध पुसा</button>
          )}
          <p role="status">
            {asked && (found.length
              ? <strong>{countEntries(found.length)}, एकूण {formatMoney(totalCost(found))}</strong>
              : "अशी नोंद नाही. दुसरं नाव किंवा तारीख टाकून बघा.")}
          </p>
        </div>
        {found.map((e) => <EntryRow key={e.id} entry={e} crop={data!.crops.get(e.cropId)!} showCrop />)}
      </main>
      <TabBar />
    </>
  );
}
