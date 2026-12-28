import { describeDay, isDay } from "./dates";
import { entryTotal, newestFirst } from "./ledger";
import type { Crop, Entry, ExtraBox, Sale } from "./types";

export type Data = { crops: Crop[]; entries: Entry[]; sales: Sale[] };
/** A deleted row: what it was and when. */
export type Gone = { id: string; table: keyof Data; updatedAt: number };
export type Snapshot = Data & { deleted: Gone[] };
export type Backup = Snapshot & { app: "sheti-vahi"; version: 1; savedAt: string };

export function makeBackup(data: Snapshot, now = new Date()): Backup {
  return { app: "sheti-vahi", version: 1, savedAt: now.toISOString(), ...data };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
/** Ids are random UUIDs, so anything stranger did not come from this app. */
const isId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v);
const positive = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

function stamps(o: Record<string, unknown>) {
  const createdAt = positive(o.createdAt) ?? 0;
  return { createdAt, updatedAt: positive(o.updatedAt) ?? createdAt };
}

function readCrop(o: unknown): Crop | null {
  if (!isObject(o) || !isId(o.id) || !str(o.name) || !isDay(o.plantedOn)) return null;
  return {
    id: str(o.id), name: str(o.name), plot: str(o.plot), plantedOn: o.plantedOn,
    acres: positive(o.acres), plants: positive(o.plants),
    endedOn: isDay(o.endedOn) ? o.endedOn : null, ...stamps(o),
  };
}

function readExtra(o: unknown): ExtraBox | null {
  if (!isObject(o) || !str(o.id)) return null;
  return { id: str(o.id), label: str(o.label), note: str(o.note), amount: positive(o.amount) ?? 0 };
}

function readEntry(o: unknown): Entry | null {
  if (!isObject(o) || !isId(o.id) || !isId(o.cropId) || !isDay(o.date) || !str(o.kind)) return null;
  const cost = positive(o.cost);
  if (cost === null) return null;
  const extras = Array.isArray(o.extras) ? o.extras.map(readExtra) : [];
  if (extras.includes(null)) return null;
  return {
    id: str(o.id), cropId: str(o.cropId), date: o.date, kind: str(o.kind), item: str(o.item),
    reason: str(o.reason), qty: positive(o.qty), unit: str(o.unit), plants: positive(o.plants),
    workers: positive(o.workers), wage: positive(o.wage), remark: str(o.remark), cost,
    extras: extras as ExtraBox[], ...stamps(o),
  };
}

function readSale(o: unknown): Sale | null {
  if (!isObject(o) || !isId(o.id) || !isId(o.cropId) || !isDay(o.date)) return null;
  const amount = positive(o.amount);
  if (amount === null) return null;
  return {
    id: str(o.id), cropId: str(o.cropId), date: o.date, item: str(o.item), qty: positive(o.qty),
    unit: str(o.unit), rate: positive(o.rate), amount, remark: str(o.remark), ...stamps(o),
  };
}

function readGone(o: unknown): Gone | null {
  if (!isObject(o) || !isId(o.id) || typeof o.updatedAt !== "number") return null;
  if (o.table !== "crops" && o.table !== "entries" && o.table !== "sales") return null;
  return { id: o.id, table: o.table, updatedAt: o.updatedAt };
}

/** Reads a backup file. Null when it is not ours or any row is damaged: never a partial read. */
export function readBackup(text: string): Snapshot | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  if (!isObject(raw) || raw.app !== "sheti-vahi" || raw.version !== 1) return null;
  if (!Array.isArray(raw.crops) || !Array.isArray(raw.entries) || !Array.isArray(raw.sales)) return null;
  const crops = raw.crops.map(readCrop);
  const entries = raw.entries.map(readEntry);
  const sales = raw.sales.map(readSale);
  // Files made before deletes were recorded do not have this list.
  const deleted = Array.isArray(raw.deleted) ? raw.deleted.map(readGone) : [];
  if ([crops, entries, sales, deleted].some((list) => list.includes(null as never))) return null;
  return { crops, entries, sales, deleted } as Snapshot;
}

/** Rows from the backup that are missing here, or newer than the copy here. */
export function rowsToRestore<T extends { id: string; updatedAt: number }>(here: T[], backup: T[]): T[] {
  const current = new Map(here.map((row) => [row.id, row.updatedAt]));
  return backup.filter((row) => row.updatedAt > (current.get(row.id) ?? -1));
}

function cell(value: string | number | null): string {
  let text = value === null ? "" : String(value);
  // A leading = + - @ would run as a formula in a spreadsheet.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One crop's ledger for a spreadsheet, oldest first. The BOM makes Excel read Marathi. */
export function toCsv(crop: Crop, entries: Entry[], sales: Sale[]): string {
  const rows: (string | number | null)[][] = [
    ["तारीख", "दिवस", "प्रकार", "काय", "कशासाठी", "किती", "एकक", "रिमार्क", "इतर डबे", "खर्च (₹)", "विक्री (₹)"],
  ];
  for (const e of newestFirst(entries).reverse()) {
    const boxes = e.extras.map((x) => [x.label, x.note, x.amount].filter(Boolean).join(" ")).join("; ");
    const work = e.workers ? `${e.workers} माणसं × ₹${e.wage ?? "?"}` : "";
    rows.push([e.date, describeDay(crop.plantedOn, e.date), e.kind, e.item, e.reason, e.qty, e.unit,
      [work, e.remark].filter(Boolean).join(", "), boxes, entryTotal(e), null]);
  }
  for (const s of newestFirst(sales).reverse()) {
    rows.push([s.date, describeDay(crop.plantedOn, s.date), "विक्री", s.item, "", s.qty, s.unit, s.remark, "", null, s.amount]);
  }
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
