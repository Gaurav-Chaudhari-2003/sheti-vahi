import Dexie, { type EntityTable } from "dexie";
import { rowsToRestore, type Data } from "./backup";
import type { Crop, Entry, Sale } from "./types";

export const db = new Dexie("sheti-vahi") as Dexie & {
  crops: EntityTable<Crop, "id">;
  entries: EntityTable<Entry, "id">;
  sales: EntityTable<Sale, "id">;
  meta: EntityTable<{ key: string; value: number }, "key">;
};

db.version(1).stores({
  crops: "id",
  entries: "id, cropId, date",
  sales: "id, cropId",
  meta: "key",
});

export const newId = () => crypto.randomUUID();

/** Id and times for a row about to be saved: kept for an old row, new for a new one. */
export function stamp(old?: { id: string; createdAt: number }) {
  const now = Date.now();
  return { id: old?.id ?? newId(), createdAt: old?.createdAt ?? now, updatedAt: now };
}

export async function deleteCrop(id: string) {
  await db.transaction("rw", db.crops, db.entries, db.sales, async () => {
    await db.entries.where("cropId").equals(id).delete();
    await db.sales.where("cropId").equals(id).delete();
    await db.crops.delete(id);
  });
}

export async function readAll(): Promise<Data> {
  return db.transaction("r", db.crops, db.entries, db.sales, async () => ({
    crops: await db.crops.toArray(),
    entries: await db.entries.toArray(),
    sales: await db.sales.toArray(),
  }));
}

/** Adds what is missing or newer. Nothing on this phone is removed. Returns rows written. */
export async function restore(backup: Data): Promise<number> {
  return db.transaction("rw", db.crops, db.entries, db.sales, async () => {
    const crops = rowsToRestore(await db.crops.toArray(), backup.crops);
    const entries = rowsToRestore(await db.entries.toArray(), backup.entries);
    const sales = rowsToRestore(await db.sales.toArray(), backup.sales);
    await db.crops.bulkPut(crops);
    await db.entries.bulkPut(entries);
    await db.sales.bulkPut(sales);
    return crops.length + entries.length + sales.length;
  });
}

const LAST_BACKUP = "lastBackup";
export const markBackedUp = () => db.meta.put({ key: LAST_BACKUP, value: Date.now() });
export const lastBackup = async () => (await db.meta.get(LAST_BACKUP))?.value ?? null;

/** Asks the browser not to clear this data when the phone runs low on space. */
export function keepData() {
  navigator.storage?.persist?.().catch(() => {});
}
