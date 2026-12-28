import { makeBackup, readBackup, type Snapshot } from "./backup";
import { CHANGES, CHANGES_SENT, markBackedUp, newId, readAll, readMeta, TABLES, type LedgerDb } from "./db";

/** One backup file. Each phone writes only its own, so two phones can never overwrite each other. */
export type BackupFile = { fileId: string; device: string; version: string };

export type Store = {
  list(): Promise<BackupFile[]>;
  read(fileId: string): Promise<string>;
  create(device: string, text: string): Promise<void>;
  update(fileId: string, text: string): Promise<void>;
};

const DEVICE = "device";
const seenKey = (fileId: string) => `seen:${fileId}`;

async function deviceId(db: LedgerDb): Promise<string> {
  return db.transaction("rw", db.meta, async () => {
    const known = await readMeta(db, DEVICE);
    if (typeof known === "string") return known;
    const made = newId();
    await db.meta.put({ key: DEVICE, value: made });
    return made;
  });
}

/** Takes in another phone's file. For each row the latest change wins, wherever it was made. */
async function takeIn(db: LedgerDb, theirs: Snapshot): Promise<boolean> {
  return db.transaction("rw", db.tables, async () => {
    let took = false;
    for (const table of TABLES) {
      for (const row of theirs[table]) {
        const here = await db.table(table).get(row.id);
        const gone = await db.deleted.get(row.id);
        if ((here && here.updatedAt >= row.updatedAt) || (gone && gone.updatedAt >= row.updatedAt)) continue;
        await db.table(table).put(row);
        await db.deleted.delete(row.id);
        took = true;
      }
    }
    for (const mark of theirs.deleted) {
      const here = await db.table(mark.table).get(mark.id);
      const gone = await db.deleted.get(mark.id);
      if ((here && here.updatedAt > mark.updatedAt) || (gone && gone.updatedAt >= mark.updatedAt)) continue;
      await db.table(mark.table).delete(mark.id);
      await db.deleted.put(mark);
      took = true;
    }
    return took;
  });
}

/** Reads what other phones changed, then writes this phone's file. Safe to stop anywhere and run again. */
export async function syncOnce(db: LedgerDb, store: Store) {
  const device = await deviceId(db);
  const files = await store.list();

  let took = false;
  for (const file of files) {
    if (file.device === device || (await readMeta(db, seenKey(file.fileId))) === file.version) continue;
    const theirs = readBackup(await store.read(file.fileId));
    // A damaged file is left alone: it is not ours to repair, and it must not stop our own backup.
    if (!theirs) continue;
    took = (await takeIn(db, theirs)) || took;
    await db.meta.put({ key: seenKey(file.fileId), value: file.version });
  }

  const mine = files.find((f) => f.device === device);
  const { snapshot, changes } = await db.transaction("r", db.tables, async () => ({
    snapshot: await readAll(db),
    changes: Number((await readMeta(db, CHANGES)) ?? 0),
  }));
  if (!mine || took || changes !== Number((await readMeta(db, CHANGES_SENT)) ?? 0)) {
    const text = JSON.stringify(makeBackup(snapshot));
    await (mine ? store.update(mine.fileId, text) : store.create(device, text));
    // Counted from before the upload, so a change made meanwhile is still waiting.
    await db.meta.put({ key: CHANGES_SENT, value: changes });
  }
  await markBackedUp(db);
}
