import { readRow } from "./backup";
import { markBackedUp, TABLES, type LedgerDb, type Pending, type TableName } from "./db";

/** One row as the cloud holds it. `data` is null once the row was deleted. */
export type CloudRow = { id: string; table: TableName; updatedAt: number; data: object | null };

export type Cloud = {
  /** Rows the cloud received after `since`, and where to start next time. */
  pull(since: number): Promise<{ rows: CloudRow[]; cursor: number }>;
  push(rows: CloudRow[]): Promise<void>;
};

const ACCOUNT = "account";
const CURSOR = "cursor";
const BATCH = 200;

/** Ties this phone to an account. The first time, everything on the phone is queued to go up. */
export async function connect(db: LedgerDb, account: string) {
  await db.transaction("rw", db.tables, async () => {
    if ((await db.meta.get(ACCOUNT))?.value === account) return;
    await db.outbox.clear();
    for (const table of TABLES) {
      const rows: { id: string; updatedAt: number }[] = await db.table(table).toArray();
      await db.outbox.bulkPut(rows.map(({ id, updatedAt }) => ({ id, table, updatedAt })));
    }
    await db.meta.bulkPut([{ key: ACCOUNT, value: account }, { key: CURSOR, value: 0 }]);
  });
}

/** Takes in rows from the cloud. For each row the latest change wins, wherever it was made. */
async function takeIn(db: LedgerDb, rows: CloudRow[], cursor: number) {
  await db.transaction("rw", db.tables, async () => {
    for (const row of rows) {
      const waiting = await db.outbox.get(row.id);
      if (waiting && waiting.updatedAt >= row.updatedAt) continue;
      const here = await db.table(row.table).get(row.id);
      if (here && here.updatedAt >= row.updatedAt) continue;
      if (row.data === null) {
        await db.table(row.table).delete(row.id);
      } else {
        const data = readRow(row.table, row.data);
        if (!data || data.id !== row.id) continue;
        await db.table(row.table).put(data);
      }
      await db.outbox.delete(row.id);
    }
    await db.meta.put({ key: CURSOR, value: cursor });
  });
}

/** Down first, then up, until nothing is waiting. Safe to stop anywhere and run again. */
export async function syncOnce(db: LedgerDb, cloud: Cloud) {
  const { rows, cursor } = await cloud.pull(Number((await db.meta.get(CURSOR))?.value ?? 0));
  await takeIn(db, rows, cursor);

  for (;;) {
    const batch: Pending[] = await db.outbox.limit(BATCH).toArray();
    if (batch.length === 0) break;
    const sending: CloudRow[] = [];
    for (const { id, table, updatedAt } of batch) {
      sending.push({ id, table, updatedAt, data: (await db.table(table).get(id)) ?? null });
    }
    await cloud.push(sending);
    await db.transaction("rw", db.outbox, async () => {
      for (const sent of batch) {
        // Changed again while it was being sent: leave it waiting for the next round.
        if ((await db.outbox.get(sent.id))?.updatedAt === sent.updatedAt) await db.outbox.delete(sent.id);
      }
    });
  }
  await markBackedUp(db);
}
