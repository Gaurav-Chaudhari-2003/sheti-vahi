"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { BackupTap } from "@/components/auto-backup";
import { Icon } from "@/components/icons";
import { cropTitle, EntryRow } from "@/components/rows";
import { Cover, CropTabs, NotFound } from "@/components/shell";
import { withQuery, type Query } from "@/components/with-query";
import { daysBetween, formatDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { newestFirst, totalCost } from "@/lib/ledger";
import { formatMoney, formatNumber } from "@/lib/numbers";
import type { Crop } from "@/lib/types";

function age(crop: Crop): string {
  const day = daysBetween(crop.plantedOn, crop.endedOn ?? today());
  if (day < 0) return `लागवडीला ${-day} दिवस बाकी`;
  return crop.endedOn ? `${day} दिवसांत संपलं` : `आज ${day} दिवसांचं`;
}

function CropPage({ id }: Query) {
  const data = useLiveQuery(async () => ({
    crop: id ? await db.crops.get(id) : undefined,
    entries: id ? await db.entries.where("cropId").equals(id).toArray() : [],
  }), [id]);

  if (!data) return null;
  const { crop, entries } = data;
  if (!crop) return <NotFound what="पीक" />;

  const facts = [age(crop), `लागवड ${formatDay(crop.plantedOn)}`, crop.acres !== null && `${formatNumber(crop.acres)} एकर`];
  return (
    <>
      <Cover title={cropTitle(crop)} sub={facts.filter(Boolean).join(", ")} back="/"
        action={<Link className="icon-btn" href={`/navin-pik?id=${crop.id}`} aria-label="पीक बदला"><Icon name="edit" /></Link>} />
      <CropTabs id={crop.id} on="pik" />
      <main className="page">
        <div className="tap"><BackupTap /></div>
        {entries.length === 0 ? (
          <div className="empty">
            <h2>वही अजून कोरी आहे</h2>
            <p>खत, फवारणी, मजुरी, ट्रॅक्टर: जो खर्च झाला तो इथे लिहा.</p>
          </div>
        ) : (
          newestFirst(entries).map((e) => <EntryRow key={e.id} entry={e} crop={crop} />)
        )}
      </main>
      <div className="dock">
        <div className="dock-total">
          <span>एकूण खर्च</span>
          <strong>{formatMoney(totalCost(entries))}</strong>
        </div>
        <Link className="btn" href={`/nond?pik=${crop.id}`}><Icon name="plus" />नवीन नोंद</Link>
      </div>
    </>
  );
}

export default withQuery(CropPage);
