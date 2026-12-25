const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const usd = (v: number, d = 0) =>
  "$" + v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const num = (v: number, d = 0) =>
  v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const pct = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}%`;

export const signed = (v: number, d = 2) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;

/** '2026-02' -> 'Feb 2026' */
export const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

/** '2026-02-14' -> 'Feb 14, 2026' */
export const dayLabel = (ymd: string) =>
  `${MONTHS[Number(ymd.slice(5, 7)) - 1]} ${Number(ymd.slice(8, 10))}, ${ymd.slice(0, 4)}`;

/** UTC timestamp for 'YYYY-MM' or 'YYYY-MM-DD' */
export const ts = (s: string) =>
  Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, s.length > 7 ? Number(s.slice(8, 10)) : 15);

export function factorValue(v: number, unit: string, decimals: number) {
  const n = num(v, decimals);
  switch (unit) {
    case "%": return `${n}%`;
    case "$tn": return `$${n}tn`;
    case "$/bbl": case "$/oz": case "$/t": case "$": return `$${n}`;
    case "pts": return `${n} pts`;
    default: return n;
  }
}

export function linkWords(r: number | null) {
  if (r == null) return { strength: "Not enough data", detail: "" };
  const a = Math.abs(r);
  const strength = a >= 0.6 ? "Strong" : a >= 0.35 ? "Moderate" : a >= 0.15 ? "Weak" : "None";
  const detail = a < 0.15 ? "no consistent pattern" : r > 0 ? "moves with gold" : "moves against gold";
  return { strength, detail };
}

