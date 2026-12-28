import Dexie, { type EntityTable } from "dexie";
import { rowsToRestore, type Data, type Gone, type Snapshot } from "./backup";
import type { Crop, Entry, Sale } from "./types";

export type TableName = keyof Data;
export const TABLES: TableName[] = ["crops", "entries", "sales"];

export type LedgerDb = Dexie & {
  crops: EntityTable<Crop, "id">;
  entries: EntityTable<Entry, "id">;
  sales: EntityTable<Sale, "id">;
  /** What was deleted, so another phone does not bring it back. */
  deleted: EntityTable<Gone, "id">;
  meta: EntityTable<{ key: string; value: number | string }, "key">;
};

export function createDb(name: string): LedgerDb {
  const made = new Dexie(name) as LedgerDb;
  made.version(1).stores({ crops: "id", entries: "id, cropId, date", sales: "id, cropId", meta: "key" });
  made.version(2).stores({ deleted: "id" });
  return made;
}

export const db = createDb("sheti-vahi");

const listeners = new Set<() => void>();
/** Runs after every change made on this phone. */
export function onLocalChange(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export const readMeta = async (on: LedgerDb, key: string) => (await on.meta.get(key))?.value;

/** Changes made on this phone so far, and how many of them the backup has. */
export const CHANGES = "changes";
export const CHANGES_SENT = "changesSent";
export async function waitingChanges(on = db): Promise<number> {
  return Number((await readMeta(on, CHANGES)) ?? 0) - Number((await readMeta(on, CHANGES_SENT)) ?? 0);
}

/** Every change goes through here: the write and its count succeed or fail together. */
async function change<T>(on: LedgerDb, write: () => Promise<T>): Promise<T> {
  const done = await on.transaction("rw", on.tables, async () => {
    const value = await write();
    await on.meta.put({ key: CHANGES, value: Number((await readMeta(on, CHANGES)) ?? 0) + 1 });
    return value;
  });
  listeners.forEach((fn) => fn());
  return done;
}

export const newId = () => crypto.randomUUID();

/** Id and times for a row about to be saved: kept for an old row, new for a new one. */
export function stamp(old?: { id: string; createdAt: number }) {
  const now = Date.now();
  return { id: old?.id ?? newId(), createdAt: old?.createdAt ?? now, updatedAt: now };
}

type RowOf = { crops: Crop; entries: Entry; sales: Sale };

export function saveRow<T extends TableName>(table: T, row: RowOf[T], on = db) {
  return change(on, () => on.table(table).put(row));
}

export function deleteRow(table: TableName, id: string, on = db) {
  return change(on, async () => {
    await on.table(table).delete(id);
    await on.deleted.put({ id, table, updatedAt: Date.now() });
  });
}

export function deleteCrop(id: string, on = db) {
  return change(on, async () => {
    const updatedAt = Date.now();
    for (const table of ["entries", "sales"] as const) {
      const ids: string[] = await on[table].where("cropId").equals(id).primaryKeys();
      await on.table(table).bulkDelete(ids);
      await on.deleted.bulkPut(ids.map((rowId) => ({ id: rowId, table, updatedAt })));
    }
    await on.crops.delete(id);
    await on.deleted.put({ id, table: "crops", updatedAt });
  });
}

export async function readAll(on = db): Promise<Snapshot> {
  return on.transaction("r", on.tables, async () => ({
    crops: await on.crops.toArray(),
    entries: await on.entries.toArray(),
    sales: await on.sales.toArray(),
    deleted: await on.deleted.toArray(),
  }));
}

/**
 * Adds what is missing or newer. Nothing on this phone is removed. Returns rows written.
 * They count as changed now: the person asked for them, so they win over an older delete.
 */
export function restore(backup: Data, on = db): Promise<number> {
  return change(on, async () => {
    const updatedAt = Date.now();
    let written = 0;
    for (const table of TABLES) {
      const rows = rowsToRestore<{ id: string; updatedAt: number }>(await on.table(table).toArray(), backup[table]);
      await on.table(table).bulkPut(rows.map((row) => ({ ...row, updatedAt })));
      await on.deleted.bulkDelete(rows.map((row) => row.id));
      written += rows.length;
    }
    return written;
  });
}

const LAST_BACKUP = "lastBackup";
export const markBackedUp = (on = db) => on.meta.put({ key: LAST_BACKUP, value: Date.now() });
export const lastBackup = async (on = db) => Number((await readMeta(on, LAST_BACKUP)) ?? 0) || null;

/** Asks the browser not to clear this data when the phone runs low on space. */
export function keepData() {
  navigator.storage?.persist?.().catch(() => {});
}
