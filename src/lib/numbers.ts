const DEVANAGARI_ZERO = "०".charCodeAt(0);

/** Reads what a person typed: "1,200", "१२००", " 12.5 ". Null when it is not a number. */
export function parseNumber(text: string): number | null {
  const plain = text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - DEVANAGARI_ZERO))
    .replace(/[,\s₹]/g, "");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(plain)) return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

/** Adds rupees through paise, so 0.1 + 0.2 stays 0.3. */
export function sumMoney(values: number[]): number {
  return values.reduce((total, v) => total + Math.round(v * 100), 0) / 100;
}

export function multiplyMoney(a: number, b: number): number {
  return Math.round(a * b * 100) / 100;
}

const numberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export const countEntries = (n: number) => `${formatNumber(n)} ${n === 1 ? "नोंद" : "नोंदी"}`;

export function formatMoney(value: number): string {
  return value < 0 ? `−₹${formatNumber(-value)}` : `₹${formatNumber(value)}`;
}
