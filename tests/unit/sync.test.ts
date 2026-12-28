import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, deleteCrop, deleteRow, readAll, restore, saveRow, type LedgerDb } from "@/lib/db";
import { connect, syncOnce, type Cloud, type CloudRow } from "@/lib/sync";
import type { Crop, Entry } from "@/lib/types";

/** Behaves like the real one: numbers each write, and refuses a row older than what it holds. */
class FakeCloud implements Cloud {
  rows = new Map<string, CloudRow & { at: number }>();
  clock = 0;
  offline = false;
  onPush: () => Promise<void> = async () => {};
  async pull(since: number) {
    if (this.offline) throw new Error("offline");
    return { rows: structuredClone([...this.rows.values()].filter((r) => r.at > since)), cursor: this.clock };
  }
  async push(rows: CloudRow[]) {
    if (this.offline) throw new Error("offline");
    if (rows.some((r) => r.updatedAt < (this.rows.get(r.id)?.updatedAt ?? 0))) throw new Error("older row");
    for (const r of structuredClone(rows)) this.rows.set(r.id, { ...r, at: ++this.clock });
    await this.onPush();
  }
}

const crop = (id: string, updatedAt = 1): Crop => ({
  id, name: "केळी", plot: "", plantedOn: "2026-10-20", acres: null, plants: null, endedOn: null, createdAt: 1, updatedAt,
});
const entry = (id: string, cost: number, updatedAt = 1): Entry => ({
  id, cropId: "c", date: "2026-10-30", kind: "खत", item: "युरिया", reason: "", qty: null, unit: "", plants: null,
  workers: null, wage: null, remark: "", cost, extras: [], createdAt: 1, updatedAt,
});

let n = 0;
let cloud: FakeCloud;
const phone = () => createDb(`phone-${n++}`);
const sync = async (db: LedgerDb) => {
  await connect(db, "me");
  await syncOnce(db, cloud);
};
const costs = async (db: LedgerDb) => (await db.entries.toArray()).map((e) => [e.id, e.cost]);

beforeEach(() => {
  cloud = new FakeCloud();
});

describe("automatic backup", () => {
  it("brings everything back on a new phone", async () => {
    const old = phone();
    await saveRow("crops", crop("c"), old);
    await saveRow("entries", entry("e", 1000), old);
    await sync(old);
    const fresh = phone();
    await sync(fresh);
    expect(await readAll(fresh)).toEqual(await readAll(old));
    expect(await fresh.outbox.count()).toBe(0);
  });

  it("sends up rows that were there before automatic backup existed", async () => {
    const db = phone();
    await db.entries.put(entry("e", 5));
    await sync(db);
    expect(cloud.rows.get("e")?.data).toMatchObject({ cost: 5 });
  });

  it("keeps changes waiting while there is no network", async () => {
    const db = phone();
    await sync(db);
    cloud.offline = true;
    await saveRow("entries", entry("e", 5), db);
    await expect(sync(db)).rejects.toThrow("offline");
    expect(await db.outbox.count()).toBe(1);
    cloud.offline = false;
    await sync(db);
    expect(await db.outbox.count()).toBe(0);
    expect(cloud.rows.size).toBe(1);
  });

  it("merges two phones, and the latest edit wins on both", async () => {
    const [a, b] = [phone(), phone()];
    await saveRow("entries", entry("e", 1, 10), a);
    await sync(a);
    await sync(b);
    await saveRow("entries", entry("e", 3, 30), b);
    await saveRow("entries", entry("e", 2, 20), a);
    await saveRow("entries", entry("f", 9, 20), a);
    await sync(b);
    await sync(a);
    await sync(b);
    expect(await costs(a)).toEqual([["e", 3], ["f", 9]]);
    expect(await costs(b)).toEqual([["e", 3], ["f", 9]]);
  });

  it("a deleted crop goes away everywhere and does not come back", async () => {
    const [a, b] = [phone(), phone()];
    await saveRow("crops", crop("c"), a);
    await saveRow("entries", entry("e", 1), a);
    await sync(a);
    await sync(b);
    await deleteCrop("c", b);
    await sync(b);
    await sync(a);
    await sync(b);
    for (const db of [a, b]) expect(await readAll(db)).toEqual({ crops: [], entries: [], sales: [] });
  });

  it("does not lose an edit made while sending", async () => {
    const db = phone();
    await saveRow("entries", entry("e", 1, 10), db);
    let once = true;
    cloud.onPush = async () => {
      if (once) {
        once = false;
        await saveRow("entries", entry("e", 2, 20), db);
      }
    };
    await sync(db);
    expect(cloud.rows.get("e")?.data).toMatchObject({ cost: 2 });
  });

  it("a backup file brings back what was deleted, and it stays", async () => {
    const db = phone();
    await saveRow("entries", entry("e", 7), db);
    const file = await readAll(db);
    await sync(db);
    await deleteRow("entries", "e", db);
    await sync(db);
    await new Promise((r) => setTimeout(r, 2));
    expect(await restore(file, db)).toBe(1);
    await sync(db);
    await sync(db);
    expect(await costs(db)).toEqual([["e", 7]]);
  });

  it("ignores damaged rows from the cloud", async () => {
    cloud.rows.set("x", { id: "x", table: "entries", updatedAt: 5, data: { id: "x", cost: "lots" }, at: ++cloud.clock });
    const db = phone();
    await sync(db);
    expect(await db.entries.count()).toBe(0);
  });

  it("a different account gets this phone's rows and starts from the beginning", async () => {
    const db = phone();
    await saveRow("entries", entry("e", 7), db);
    await sync(db);
    cloud = new FakeCloud();
    await connect(db, "someone-else");
    await syncOnce(db, cloud);
    expect(cloud.rows.size).toBe(1);
  });
});
