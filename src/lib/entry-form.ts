import { isDay } from "./dates";
import { product } from "./ledger";
import { LABOUR, MATERIAL_KINDS } from "./lists";
import { parseNumber, sumMoney } from "./numbers";
import type { Entry } from "./types";

/** The entry form as typed: every number is still text. */
export type EntryForm = {
  date: string; kind: string; item: string; reason: string; qty: string; unit: string; plants: string;
  workers: string; wage: string; remark: string; cost: string;
  extras: { id: string; label: string; note: string; amount: string }[];
};

export function emptyForm(date: string, plants: number | null): EntryForm {
  return {
    date, kind: "खत", item: "", reason: "", qty: "", unit: "किलो", plants: plants?.toString() ?? "",
    workers: "", wage: "", remark: "", cost: "", extras: [],
  };
}

export function toForm(e: Entry): EntryForm {
  const text = (n: number | null) => n?.toString() ?? "";
  return {
    date: e.date, kind: e.kind, item: e.item, reason: e.reason, qty: text(e.qty), unit: e.unit || "किलो",
    plants: text(e.plants), workers: text(e.workers), wage: text(e.wage), remark: e.remark,
    // Left blank when it was worked out, so changing the workers changes the cost too.
    cost: e.cost === 0 || e.cost === product(e.workers, e.wage) ? "" : String(e.cost),
    extras: e.extras.map((x) => ({ ...x, amount: x.amount ? String(x.amount) : "" })),
  };
}

export const isMaterial = (kind: string) => MATERIAL_KINDS.includes(kind);
export const isLabour = (kind: string) => kind === LABOUR;

export function formCost(f: EntryForm): number {
  const worked = isLabour(f.kind) ? product(parseNumber(f.workers), parseNumber(f.wage)) : null;
  return parseNumber(f.cost) ?? worked ?? 0;
}

export function formTotal(f: EntryForm): number {
  return sumMoney([formCost(f), ...f.extras.map((x) => parseNumber(x.amount) ?? 0)]);
}

const NOT_A_NUMBER = "फक्त आकडा टाका";
const wrong = (text: string) => (text.trim() && parseNumber(text) === null ? NOT_A_NUMBER : undefined);

export function formErrors(f: EntryForm): Record<string, string | undefined> {
  return {
    date: isDay(f.date) ? undefined : "तारीख टाका",
    kind: f.kind.trim() ? undefined : "प्रकार निवडा किंवा लिहा",
    item: isMaterial(f.kind) && !f.item.trim() ? "काय दिलं ते टाका" : undefined,
    qty: isMaterial(f.kind) ? wrong(f.qty) : undefined,
    plants: isMaterial(f.kind) ? wrong(f.plants) : undefined,
    workers: isLabour(f.kind) ? wrong(f.workers) : undefined,
    wage: isLabour(f.kind) ? wrong(f.wage) : undefined,
    cost: wrong(f.cost),
    ...Object.fromEntries(f.extras.map((x) => [
      x.id, wrong(x.amount) ?? (x.amount.trim() && !x.label.trim() ? "डब्याचं नाव टाका" : undefined),
    ])),
  };
}

/** What gets stored. Fields hidden for this kind are dropped, and so are empty boxes. */
export function fromForm(f: EntryForm): Omit<Entry, "id" | "cropId" | "createdAt" | "updatedAt"> {
  const material = isMaterial(f.kind);
  const labour = isLabour(f.kind);
  const qty = material ? parseNumber(f.qty) : null;
  return {
    date: f.date, kind: f.kind.trim(), item: material ? f.item.trim() : "", reason: f.reason.trim(),
    qty, unit: qty === null ? "" : f.unit, plants: material ? parseNumber(f.plants) : null,
    workers: labour ? parseNumber(f.workers) : null, wage: labour ? parseNumber(f.wage) : null,
    remark: f.remark.trim(), cost: formCost(f),
    extras: f.extras
      .filter((x) => x.label.trim() || x.note.trim() || x.amount.trim())
      .map((x) => ({ id: x.id, label: x.label.trim(), note: x.note.trim(), amount: parseNumber(x.amount) ?? 0 })),
  };
}
