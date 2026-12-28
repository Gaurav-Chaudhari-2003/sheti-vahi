"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BackupTap, useBackup, useBackupLine } from "@/components/auto-backup";
import { Icon } from "@/components/icons";
import { cropTitle } from "@/components/rows";
import { Cover, TabBar } from "@/components/shell";
import { hasDrive } from "@/lib/auto-backup";
import { daysBetween, formatDay, today } from "@/lib/dates";
import { db, lastBackup } from "@/lib/db";
import { canInstall, install, subscribeInstall } from "@/lib/install";
import { totalCost } from "@/lib/ledger";
import { formatMoney } from "@/lib/numbers";
import type { Crop, Entry } from "@/lib/types";

const WEEK = 7 * 86_400_000;

export default function Home() {
  const data = useLiveQuery(async () => ({
    crops: await db.crops.toArray(),
    entries: await db.entries.toArray(),
    backedUpAt: await lastBackup(),
    now: Date.now(),
  }));
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false);

  const { email } = useBackup();
  const backupLine = useBackupLine();

  if (!data) return <><Cover title="शेती वही" /><main /><TabBar /></>;

  const { crops, entries, backedUpAt, now } = data;
  const growing = crops.filter((c) => !c.endedOn).sort((a, b) => b.plantedOn.localeCompare(a.plantedOn));
  const finished = crops.filter((c) => c.endedOn).sort((a, b) => b.endedOn!.localeCompare(a.endedOn!));
  const of = (crop: Crop) => entries.filter((e) => e.cropId === crop.id);
  const unsaved = entries.filter((e) => e.updatedAt > (backedUpAt ?? 0)).length;
  const remind = unsaved >= 5 && now - (backedUpAt ?? 0) > WEEK;

  return (
    <>
      <Cover title="शेती वही" sub={backupLine ?? (crops.length ? undefined : "पिकाचा खर्च, दिवस आणि हिशोब")} />
      <main className="pad">
        {installable && (
          <div className="note">
            <p>शेती वही फोनवर ठेवा. मग नेटवर्क नसलं तरी उघडेल.</p>
            <button type="button" className="btn" onClick={install}>फोनवर ठेवा</button>
          </div>
        )}
        {hasDrive && email === null && (
          <div className="note">
            <p>{crops.length ? "तुमची वही फक्त या फोनवर आहे. Google Drive जोडलं तर फोन हरवला तरी नोंदी परत मिळतील." : "आधी वही वापरली आहे? Google Drive जोडा, सगळं परत येईल."}</p>
            <Link className={crops.length ? "btn" : "btn line"} href="/backup">Google Drive जोडा</Link>
          </div>
        )}
        <BackupTap />
        {!hasDrive && remind && (
          <div className="note">
            <p>{unsaved} नोंदींचा बॅकअप झालेला नाही. फोन हरवला तर त्या परत मिळणार नाहीत.</p>
            <Link className="btn" href="/backup">बॅकअप घ्या</Link>
          </div>
        )}
        {crops.length === 0 ? (
          <div className="empty">
            <h2>पहिलं पीक जोडा</h2>
            <p>पिकाचं नाव आणि लागवडीची तारीख टाका. दिवस आणि एकूण खर्च आपोआप निघेल.</p>
            <Link className="btn" href="/navin-pik"><Icon name="plus" />पीक जोडा</Link>
          </div>
        ) : (
          <>
            {growing.map((c) => <CropCard key={c.id} crop={c} entries={of(c)} />)}
            <Link className="btn line" href="/navin-pik"><Icon name="plus" />पीक जोडा</Link>
            {finished.length > 0 && <h2 className="label">संपलेली पिकं</h2>}
            {finished.map((c) => <CropCard key={c.id} crop={c} entries={of(c)} />)}
          </>
        )}
      </main>
      <TabBar />
    </>
  );
}

function CropCard({ crop, entries }: { crop: Crop; entries: Entry[] }) {
  const day = daysBetween(crop.plantedOn, crop.endedOn ?? today());
  return (
    <Link className="crop" href={`/pik?id=${crop.id}`}>
      <div className="crop-day">
        <b>{Math.abs(day)}</b>
        <span>{day < 0 ? "दिवस बाकी" : "दिवस"}</span>
      </div>
      <div className="crop-body">
        <h2>{cropTitle(crop)}</h2>
        <p>लागवड {formatDay(crop.plantedOn)}</p>
        <strong>{formatMoney(totalCost(entries))}</strong>
      </div>
    </Link>
  );
}
