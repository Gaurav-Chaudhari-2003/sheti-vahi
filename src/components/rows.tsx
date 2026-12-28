import Link from "next/link";
import { daysBetween, formatDayShort } from "@/lib/dates";
import { entryTotal } from "@/lib/ledger";
import { formatMoney, formatNumber } from "@/lib/numbers";
import type { Crop, Entry, Sale } from "@/lib/types";

function MarginDay({ plantedOn, day }: { plantedOn: string; day: string }) {
  const n = daysBetween(plantedOn, day);
  return (
    <div className="row-day">
      {n === 0 ? <b className="word">लागवड</b> : <b>{n < 0 ? `−${-n}` : n}</b>}
      {n !== 0 && <span>दिवस</span>}
      <span>{formatDayShort(day)}</span>
    </div>
  );
}

const amount = (qty: number | null, unit: string) => (qty === null ? "" : `${formatNumber(qty)} ${unit}`);

export function EntryRow({ entry: e, crop, showCrop }: { entry: Entry; crop: Crop; showCrop?: boolean }) {
  const facts = [
    e.item && e.kind,
    amount(e.qty, e.unit),
    e.plants !== null && `${formatNumber(e.plants)} खोडं`,
    e.workers !== null && `${formatNumber(e.workers)} माणसं`,
  ].filter(Boolean);
  return (
    <Link className="row" href={`/nond?pik=${e.cropId}&id=${e.id}`}>
      <MarginDay plantedOn={crop.plantedOn} day={e.date} />
      <div className="row-body">
        {showCrop && <p>{cropTitle(crop)}</p>}
        <h3>{e.item || e.kind}</h3>
        {facts.length > 0 && <p>{facts.join(", ")}</p>}
        {e.reason && <p>{e.reason}</p>}
        {e.remark && <p>{e.remark}</p>}
        {e.extras.map((x) => (
          <p key={x.id}>+ {[x.label, x.note, x.amount ? formatMoney(x.amount) : ""].filter(Boolean).join(", ")}</p>
        ))}
      </div>
      <div className="row-cost">{formatMoney(entryTotal(e))}</div>
    </Link>
  );
}

export function SaleRow({ sale: s, crop }: { sale: Sale; crop: Crop }) {
  return (
    <Link className="row" href={`/vikri?pik=${s.cropId}&id=${s.id}`}>
      <MarginDay plantedOn={crop.plantedOn} day={s.date} />
      <div className="row-body">
        <h3>{s.item || "माल"}</h3>
        {s.qty !== null && <p>{amount(s.qty, s.unit)}{s.rate !== null && ` × ${formatMoney(s.rate)}`}</p>}
        {s.remark && <p>{s.remark}</p>}
      </div>
      <div className="row-cost gain">{formatMoney(s.amount)}</div>
    </Link>
  );
}

export const cropTitle = (crop: Crop) => (crop.plot ? `${crop.name} (${crop.plot})` : crop.name);
