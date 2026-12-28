import { describe, expect, it } from "vitest";
import { makeBackup, readBackup, rowsToRestore, toCsv } from "@/lib/backup";
import { daysBetween, describeDay, formatDay, isDay } from "@/lib/dates";
import { costByKind, dosePerPlant, matches, product, result, suggestions, totalCost } from "@/lib/ledger";
import { formatMoney, parseNumber, sumMoney } from "@/lib/numbers";
import type { Crop, Entry, Sale } from "@/lib/types";

const crop: Crop = {
  id: "c1", name: "हरभरा", plot: "", plantedOn: "2026-10-20", acres: 2, plants: null,
  endedOn: null, createdAt: 1, updatedAt: 1,
};
const entry = (over: Partial<Entry> = {}): Entry => ({
  id: "e1", cropId: "c1", date: "2026-10-30", kind: "खत", item: "युरिया", reason: "वाढीसाठी", qty: 50,
  unit: "किलो", plants: null, workers: null, wage: null, remark: "", cost: 1000, extras: [],
  createdAt: 1, updatedAt: 1, ...over,
});
const sale = (over: Partial<Sale> = {}): Sale => ({
  id: "s1", cropId: "c1", date: "2027-02-20", item: "माल", qty: 12, unit: "क्विंटल", rate: 6000,
  amount: 72000, remark: "", createdAt: 1, updatedAt: 1, ...over,
});

describe("numbers", () => {
  it("reads Marathi digits, commas and the rupee sign", () => {
    expect(parseNumber("१२००")).toBe(1200);
    expect(parseNumber("₹1,20,000")).toBe(120000);
    expect(parseNumber("12.5")).toBe(12.5);
  });
  it("rejects what is not a plain number", () => {
    for (const bad of ["", "abc", "-5", "1e9", "1.2.3", "."]) expect(parseNumber(bad)).toBeNull();
  });
  it("adds without floating point drift", () => expect(sumMoney([0.1, 0.2])).toBe(0.3));
  it("groups in lakhs and marks losses", () => {
    expect(formatMoney(500000)).toBe("₹5,00,000");
    expect(formatMoney(-1500)).toBe("−₹1,500");
  });
});

describe("dates", () => {
  it("counts days after, on and before planting", () => {
    expect(describeDay("2026-10-20", "2026-10-30")).toBe("लागवडीनंतर 10 दिवसांनी");
    expect(describeDay("2026-10-20", "2026-10-20")).toBe("लागवडीचा दिवस");
    expect(describeDay("2026-10-20", "2026-10-15")).toBe("लागवडीच्या 5 दिवस आधी");
  });
  it("crosses a leap day and a year end", () => {
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("rejects days that do not exist", () => {
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-02-28")).toBe(true);
  });
  it("names the month in Marathi", () => expect(formatDay("2026-12-28")).toBe("28 डिसें 2026"));
});

describe("ledger", () => {
  it("raises the grand total with each entry", () => {
    expect(totalCost([entry()])).toBe(1000);
    expect(totalCost([entry(), entry({ id: "e2" })])).toBe(2000);
  });
  it("counts extra boxes in the total and under their own kind", () => {
    const rows = [entry({ extras: [{ id: "x", label: "मजुरी", note: "", amount: 300 }] }), entry({ kind: "मजुरी", cost: 200 })];
    expect(totalCost(rows)).toBe(1500);
    expect(costByKind(rows).map((k) => [k.kind, k.amount])).toEqual([["खत", 1000], ["मजुरी", 500]]);
  });
  it("puts an unnamed box under other", () =>
    expect(costByKind([entry({ cost: 0, extras: [{ id: "x", label: " ", note: "", amount: 9 }] })])[0].kind).toBe("इतर"));
  it("matches the gram example: 50,000 spent, 82,000 earned", () => {
    const r = result([entry({ cost: 50000 })], [sale(), sale({ id: "s2", item: "चारा", amount: 10000 })]);
    expect(r).toEqual({ cost: 50000, income: 82000, profit: 32000, percent: 64 });
  });
  it("shows a loss, and no percent when nothing was spent", () => {
    expect(result([entry({ cost: 500000 })], [sale({ amount: 400000 })]).profit).toBe(-100000);
    expect(result([], [sale()]).percent).toBeNull();
  });
  it("works out the dose for one plant", () => {
    expect(dosePerPlant(50, "किलो", 5000)).toBe("10 ग्रॅम");
    expect(dosePerPlant(5, "पोती", 5000)).toBeNull();
    expect(dosePerPlant(50, "किलो", null)).toBeNull();
  });
  it("multiplies only when both numbers are there", () => {
    expect(product(12, 6000)).toBe(72000);
    expect(product(12, null)).toBeNull();
  });
  it("offers names used before first, without repeats", () =>
    expect(suggestions(["कार्बो", "युरिया", "युरिया "], ["NPK", "युरिया"])).toEqual(["युरिया", "कार्बो", "NPK"]));
});

describe("search", () => {
  it("finds every typed word, in any field, whatever the joiners", () => {
    const e = entry({ item: "ह्युमिक अ\u200Dॅसिड", extras: [{ id: "x", label: "ट्रॅक्टर", note: "", amount: 1 }] });
    expect(matches(e, "केळी", "अॅसिड")).toBe(true);
    expect(matches(e, "केळी", "केळी ट्रॅक्टर")).toBe(true);
    expect(matches(e, "केळी", "केळी युरिया")).toBe(false);
  });
});

describe("backup", () => {
  const data = { crops: [crop], entries: [entry()], sales: [sale()], deleted: [{ id: "e9", table: "entries" as const, updatedAt: 3 }] };
  it("survives a round trip", () => expect(readBackup(JSON.stringify(makeBackup(data)))).toEqual(data));
  it("reads files made before deletes were recorded", () => {
    const old = { ...makeBackup(data), deleted: undefined };
    expect(readBackup(JSON.stringify(old))).toEqual({ ...data, deleted: [] });
  });
  it("refuses other files and damaged rows", () => {
    expect(readBackup("hello")).toBeNull();
    expect(readBackup("{}")).toBeNull();
    const bad = makeBackup({ ...data, entries: [{ ...entry(), date: "2026-99-99" }] });
    expect(readBackup(JSON.stringify(bad))).toBeNull();
    const negative = makeBackup({ ...data, entries: [entry({ cost: -5 })] });
    expect(readBackup(JSON.stringify(negative))).toBeNull();
  });
  it("restores only missing or newer rows", () => {
    const here = [entry({ updatedAt: 5 })];
    expect(rowsToRestore(here, [entry({ updatedAt: 4 })])).toEqual([]);
    expect(rowsToRestore(here, [entry({ updatedAt: 6 }), entry({ id: "e2" })])).toHaveLength(2);
  });
  it("writes a spreadsheet file that cannot run formulas", () => {
    const csv = toCsv(crop, [entry({ remark: '=1+1, "x"' })], [sale()]);
    expect(csv.startsWith("\uFEFFतारीख")).toBe(true);
    expect(csv).toContain(`"'=1+1, ""x"""`);
    expect(csv.split("\r\n")).toHaveLength(3);
  });
});
