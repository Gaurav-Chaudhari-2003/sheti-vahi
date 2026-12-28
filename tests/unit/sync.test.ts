import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, deleteCrop, deleteRow, readAll, restore, saveRow, waitingChanges, type LedgerDb } from "@/lib/db";
import { syncOnce, type Store } from "@/lib/sync";
import type { Crop, Entry } from "@/lib/types";

class FakeDrive implements Store {
  files = new Map<string, { device: string; text: string; version: number }>();
  offline = false;
  reads = 0;
  writes = 0;
  duringWrite: () => Promise<unknown> = async () => {};
  private check() {
    if (this.offline) throw new Error("offline");
  }
  async list() {
    this.check();
    return [...this.files].map(([fileId, f]) => ({ fileId, device: f.device, version: String(f.version) }));
  }
  async read(id: string) {
    this.check();
    this.reads++;
    return this.files.get(id)!.text;
  }
  async create(device: string, text: string) {
    await this.write(`file-${this.files.size}`, device, text);
  }
  async update(id: string, text: string) {
    await this.write(id, this.files.get(id)!.device, text);
  }
  private async write(id: string, device: string, text: string) {
    this.check();
    await this.duringWrite();
    this.files.set(id, { device, text, version: ++this.writes });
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
let drive: FakeDrive;
const phone = () => createDb(`phone-${n++}`);
const sync = (db: LedgerDb) => syncOnce(db, drive);
const costs = async (db: LedgerDb) => (await db.entries.toArray()).map((e) => [e.id, e.cost]);

beforeEach(() => {
  drive = new FakeDrive();
});

describe("Drive backup", () => {
  it("brings everything back on a new phone", async () => {
    const old = phone();
    await saveRow("crops", crop("c"), old);
    await saveRow("entries", entry("e", 1000), old);
    await sync(old);
    const fresh = phone();
    await sync(fresh);
    expect(await readAll(fresh)).toEqual(await readAll(old));
  });

  it("sends up a ledger that was there before backup was turned on", async () => {
    const db = phone();
    await db.entries.put(entry("e", 5));
    await sync(db);
    expect([...drive.files.values()][0].text).toContain('"cost":5');
  });

  it("counts what is waiting while there is no network", async () => {
    const db = phone();
    await sync(db);
    drive.offline = true;
    await saveRow("entries", entry("e", 5), db);
    await saveRow("entries", entry("f", 5), db);
    await expect(sync(db)).rejects.toThrow("offline");
    expect(await waitingChanges(db)).toBe(2);
    drive.offline = false;
    await sync(db);
    expect(await waitingChanges(db)).toBe(0);
  });

  it("merges two phones, and the latest edit wins on both", async () => {
    const [a, b] = [phone(), phone()];
    await saveRow("entries", entry("e", 1, 10), a);
    await sync(a);
    await sync(b);
    await saveRow("entries", entry("e", 3, 30), b);
    await saveRow("entries", entry("e", 2, 20), a);
    await saveRow("entries", entry("f", 9, 20), a);
    await Promise.all([sync(a), sync(b)]);
    await sync(a);
    await sync(b);
    expect(await costs(a)).toEqual([["e", 3], ["f", 9]]);
    expect(await costs(b)).toEqual([["e", 3], ["f", 9]]);
  });

  it("settles: with nothing new, it neither reads nor writes files", async () => {
    const [a, b] = [phone(), phone()];
    await saveRow("entries", entry("e", 1), a);
    for (const db of [a, b, a, b, a, b]) await sync(db);
    const { reads, writes } = drive;
    for (const db of [a, b, a, b]) await sync(db);
    expect([drive.reads, drive.writes]).toEqual([reads, writes]);
  });

  it("a deleted crop goes away everywhere and does not come back", async () => {
    const [a, b] = [phone(), phone()];
    await saveRow("crops", crop("c"), a);
    await saveRow("entries", entry("e", 1), a);
    await sync(a);
    await sync(b);
    await deleteCrop("c", b);
    for (const db of [b, a, b, a]) await sync(db);
    for (const db of [a, b]) expect(await readAll(db)).toMatchObject({ crops: [], entries: [], sales: [] });
  });

  it("does not lose a change made while sending", async () => {
    const db = phone();
    await saveRow("entries", entry("e", 1, 10), db);
    let once = true;
    drive.duringWrite = async () => {
      if (once) {
        once = false;
        await saveRow("entries", entry("e", 2, 20), db);
      }
    };
    await sync(db);
    expect(await waitingChanges(db)).toBe(1);
    await sync(db);
    expect([...drive.files.values()][0].text).toContain('"cost":2');
  });

  it("a backup file brings back what was deleted, and it stays", async () => {
    const [a, b] = [phone(), phone()];
    await saveRow("entries", entry("e", 7), a);
    const file = await readAll(a);
    await sync(a);
    await sync(b);
    await deleteRow("entries", "e", a);
    for (const db of [a, b, a]) await sync(db);
    await new Promise((r) => setTimeout(r, 2));
    expect(await restore(file, a)).toBe(1);
    for (const db of [a, b, a, b]) await sync(db);
    expect(await costs(a)).toEqual([["e", 7]]);
    expect(await costs(b)).toEqual([["e", 7]]);
  });

  it("makes its file again when it was removed from Drive", async () => {
    const db = phone();
    await saveRow("entries", entry("e", 7), db);
    await sync(db);
    drive.files.clear();
    await sync(db);
    expect(drive.files.size).toBe(1);
  });

  it("a damaged file from another phone does not stop this one's backup", async () => {
    drive.files.set("bad", { device: "x", text: "{broken", version: 1 });
    const db = phone();
    await saveRow("entries", entry("e", 7), db);
    await sync(db);
    expect(drive.files.size).toBe(2);
    expect(drive.files.get("bad")!.text).toBe("{broken");
  });
});
