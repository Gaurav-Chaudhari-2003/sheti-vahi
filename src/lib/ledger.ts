import { multiplyMoney, sumMoney } from "./numbers";
import type { Entry, Sale } from "./types";

export const OTHER = "इतर";

export function entryTotal(entry: Pick<Entry, "cost" | "extras">): number {
  return sumMoney([entry.cost, ...entry.extras.map((x) => x.amount)]);
}

export function totalCost(entries: Pick<Entry, "cost" | "extras">[]): number {
  return sumMoney(entries.map(entryTotal));
}

export type KindTotal = { kind: string; amount: number; share: number };

/** Spend per kind, largest first. An extra box counts under its own label. */
export function costByKind(entries: Pick<Entry, "kind" | "cost" | "extras">[]): KindTotal[] {
  const amounts = new Map<string, number[]>();
  const add = (kind: string, amount: number) => {
    if (amount === 0) return;
    const key = kind.trim() || OTHER;
    amounts.set(key, [...(amounts.get(key) ?? []), amount]);
  };
  for (const e of entries) {
    add(e.kind, e.cost);
    for (const x of e.extras) add(x.label, x.amount);
  }
  const total = totalCost(entries);
  return [...amounts]
    .map(([kind, list]) => {
      const amount = sumMoney(list);
      return { kind, amount, share: total ? amount / total : 0 };
    })
    .sort((a, b) => b.amount - a.amount);
}

export type Result = { cost: number; income: number; profit: number; percent: number | null };

export function result(entries: Entry[], sales: Pick<Sale, "amount">[]): Result {
  const cost = totalCost(entries);
  const income = sumMoney(sales.map((s) => s.amount));
  const profit = sumMoney([income, -cost]);
  return { cost, income, profit, percent: cost > 0 ? Math.round((profit / cost) * 100) : null };
}

/** qty x rate, or null while either is missing. */
export function product(a: number | null, b: number | null): number | null {
  return a === null || b === null ? null : multiplyMoney(a, b);
}

/** Dose for one plant, in the small unit (gram or ml). Null when it cannot be worked out. */
export function dosePerPlant(qty: number | null, unit: string, plants: number | null): string | null {
  if (!qty || !plants) return null;
  const small: Record<string, [string, number]> = {
    किलो: ["ग्रॅम", 1000],
    ग्रॅम: ["ग्रॅम", 1],
    लिटर: ["मिली", 1000],
    मिली: ["मिली", 1],
  };
  const rule = small[unit];
  if (!rule) return null;
  const dose = Number(((qty * rule[1]) / plants).toPrecision(3));
  return `${dose} ${rule[0]}`;
}

/** Names used before come first (most used on top), then the ready-made list. */
export function suggestions(used: string[], ready: string[]): string[] {
  const counts = new Map<string, number>();
  for (const raw of used) {
    const name = raw.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const mine = [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  return [...mine, ...ready.filter((name) => !counts.has(name))];
}

export function newestFirst<T extends { date: string; createdAt: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/** Folds spelling differences that look the same on screen: case, joiners, spaces. */
export function fold(text: string): string {
  return text.normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function matches(entry: Entry, cropName: string, query: string): boolean {
  const text = fold([cropName, entry.kind, entry.item, entry.reason, entry.remark,
    ...entry.extras.flatMap((x) => [x.label, x.note])].join(" "));
  return fold(query).split(" ").every((word) => text.includes(word));
}
