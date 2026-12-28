import Dexie, { type EntityTable } from "dexie";
import { rowsToRestore, type Data } from "./backup";
import type { Crop, Entry, Sale } from "./types";

export type TableName = "crops" | "entries" | "sales";
export const TABLES: TableName[] = ["crops", "entries", "sales"];

/** A change the cloud has not received yet. When the row itself is gone, it was deleted. */
export type Pending = { id: string; table: TableName; updatedAt: number };

export type LedgerDb = Dexie & {
  crops: EntityTable<Crop, "id">;
  entries: EntityTable<Entry, "id">;
  sales: EntityTable<Sale, "id">;
  outbox: EntityTable<Pending, "id">;
  meta: EntityTable<{ key: string; value: number | string }, "key">;
};

export function createDb(name: string): LedgerDb {
  const made = new Dexie(name) as LedgerDb;
  made.version(1).stores({ crops: "id", entries: "id, cropId, date", sales: "id, cropId", meta: "key" });
  made.version(2).stores({ outbox: "id" });
  return made;
}

export const db = createDb("sheti-vahi");

const listeners = new Set<() => void>();
/** Runs after every change made on this phone. */
export function onLocalChange(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
const changed = () => listeners.forEach((fn) => fn());

export const newId = () => crypto.randomUUID();

/** Id and times for a row about to be saved: kept for an old row, new for a new one. */
export function stamp(old?: { id: string; createdAt: number }) {
  const now = Date.now();
  return { id: old?.id ?? newId(), createdAt: old?.createdAt ?? now, updatedAt: now };
}

type RowOf = { crops: Crop; entries: Entry; sales: Sale };

/** The row and its place in the outbox are written together, so no change can miss the backup. */
export async function saveRow<T extends TableName>(table: T, row: RowOf[T], on = db) {
  await on.transaction("rw", on.table(table), on.outbox, async () => {
    await on.table(table).put(row);
    await on.outbox.put({ id: row.id, table, updatedAt: row.updatedAt });
  });
  changed();
}

export async function deleteRow(table: TableName, id: string, on = db) {
  await on.transaction("rw", on.table(table), on.outbox, async () => {
    await on.table(table).delete(id);
    await on.outbox.put({ id, table, updatedAt: Date.now() });
  });
  changed();
}

export async function deleteCrop(id: string, on = db) {
  await on.transaction("rw", on.crops, on.entries, on.sales, on.outbox, async () => {
    const updatedAt = Date.now();
    for (const table of ["entries", "sales"] as const) {
      const ids = await on[table].where("cropId").equals(id).primaryKeys();
      await on.table(table).bulkDelete(ids);
      await on.outbox.bulkPut(ids.map((rowId) => ({ id: rowId, table, updatedAt })));
    }
    await on.crops.delete(id);
    await on.outbox.put({ id, table: "crops", updatedAt });
  });
  changed();
}

export async function readAll(on = db): Promise<Data> {
  return on.transaction("r", on.crops, on.entries, on.sales, async () => ({
    crops: await on.crops.toArray(),
    entries: await on.entries.toArray(),
    sales: await on.sales.toArray(),
  }));
}

/**
 * Adds what is missing or newer. Nothing on this phone is removed. Returns rows written.
 * They count as changed now: the person asked for them, so they win over an older delete.
 */
export async function restore(backup: Data, on = db): Promise<number> {
  const count = await on.transaction("rw", on.crops, on.entries, on.sales, on.outbox, async () => {
    const updatedAt = Date.now();
    let written = 0;
    for (const table of TABLES) {
      const rows = rowsToRestore<{ id: string; updatedAt: number }>(await on.table(table).toArray(), backup[table]);
      await on.table(table).bulkPut(rows.map((row) => ({ ...row, updatedAt })));
      await on.outbox.bulkPut(rows.map(({ id }) => ({ id, table, updatedAt })));
      written += rows.length;
    }
    return written;
  });
  changed();
  return count;
}

const LAST_BACKUP = "lastBackup";
export const markBackedUp = (on = db) => on.meta.put({ key: LAST_BACKUP, value: Date.now() });
export const lastBackup = async (on = db) => Number((await on.meta.get(LAST_BACKUP))?.value ?? 0) || null;

/** Asks the browser not to clear this data when the phone runs low on space. */
export function keepData() {
  navigator.storage?.persist?.().catch(() => {});
}
