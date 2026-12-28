"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { AutoBackup } from "@/components/auto-backup";
import { cropTitle } from "@/components/rows";
import { Cover, TabBar } from "@/components/shell";
import { hasDrive } from "@/lib/auto-backup";
import { makeBackup, readBackup, toCsv } from "@/lib/backup";
import { formatDay, toDay, today } from "@/lib/dates";
import { db, lastBackup, markBackedUp, readAll, restore } from "@/lib/db";
import type { Crop } from "@/lib/types";

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Phones share .txt files but often refuse .json, so the backup is JSON inside a .txt file.
async function backupFile() {
  return new File([JSON.stringify(makeBackup(await readAll()))], `sheti-vahi-${today()}.txt`, { type: "text/plain" });
}

export default function BackupPage() {
  const [message, setMessage] = useState("");
  const data = useLiveQuery(async () => ({ at: await lastBackup(), crops: await db.crops.toArray() }));

  const save = async () => {
    download(await backupFile());
    await markBackedUp();
    setMessage("बॅकअपची फाइल फोनच्या Downloads मध्ये आली.");
  };

  const share = async () => {
    const file = await backupFile();
    if (!navigator.canShare?.({ files: [file] })) return save();
    try {
      await navigator.share({ files: [file], title: "शेती वही बॅकअप" });
      await markBackedUp();
      setMessage("बॅकअप पाठवला.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage("पाठवता आलं नाही. \"फोनमध्ये सेव्ह करा\" वापरा.");
    }
  };

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    const backup = readBackup(await file.text());
    input.value = "";
    if (!backup) return setMessage("ही शेती वहीची बॅकअप फाइल नाही, किंवा खराब झाली आहे. काहीही बदललं नाही.");
    const count = await restore(backup);
    setMessage(count ? `${count} नोंदी परत आणल्या.` : "फाइलमधलं सगळं या फोनवर आधीच आहे.");
  };

  const exportCrop = async (crop: Crop) => {
    const entries = await db.entries.where("cropId").equals(crop.id).toArray();
    const sales = await db.sales.where("cropId").equals(crop.id).toArray();
    download(new File([toCsv(crop, entries, sales)], `${cropTitle(crop)}-${today()}.csv`, { type: "text/csv" }));
    setMessage(`${cropTitle(crop)}: Excel ची फाइल Downloads मध्ये आली.`);
  };

  return (
    <>
      <Cover title="बॅकअप" sub={data ? (data.at ? `शेवटचा बॅकअप ${formatDay(toDay(new Date(data.at)))}` : "अजून बॅकअप घेतलेला नाही") : undefined} />
      <main className="pad">
        <p role="status" className={message ? "note" : undefined}>{message}</p>
        {hasDrive && <AutoBackup />}
        <section className="box">
          <h2>{hasDrive ? "बॅकअपची फाइल" : "बॅकअप घ्या"}</h2>
          <p>{hasDrive ? "हवं असेल तर स्वतःजवळ एक फाइल पण ठेवा." : "तुमची वही फक्त या फोनवर आहे. फोन हरवला किंवा बदलला तर ही फाइल लागेल."}</p>
          <button type="button" className={hasDrive ? "btn line" : "btn"} onClick={share}>WhatsApp किंवा Drive वर पाठवा</button>
          <button type="button" className="btn line" onClick={save}>फोनमध्ये सेव्ह करा</button>
        </section>
        <section className="box">
          <h2>फाइलमधून परत आणा</h2>
          <p>जुनी फाइल निवडा. या फोनवरच्या नोंदी तशाच राहतात, नसलेल्या परत येतात.</p>
          <label className="btn line">
            फाइल निवडा
            <input type="file" className="sr-only" accept=".txt,.json,text/plain,application/json" onChange={open} />
          </label>
        </section>
        {data && data.crops.length > 0 && (
          <section className="box">
            <h2>Excel मध्ये बघा</h2>
            {data.crops.map((c) => (
              <button key={c.id} type="button" className="btn line" onClick={() => exportCrop(c)}>{cropTitle(c)}</button>
            ))}
          </section>
        )}
        <Link className="quiet" href="/privacy">प्रायव्हसी पॉलिसी</Link>
      </main>
      <TabBar />
    </>
  );
}
