const DAY = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm >= 7.5 ? 10 : norm >= 3.5 ? 5 : norm >= 1.5 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

export function logTicks(min: number, max: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++)
    for (const m of [1, 2, 5]) {
      const v = m * Math.pow(10, e);
      if (v >= min && v <= max) out.push(v);
    }
  return out.length >= 2 ? out : niceTicks(min, max, 3);
}

export type XTick = { t: number; label: string };

export function timeTicks(t0: number, t1: number, width: number): XTick[] {
  const span = t1 - t0;
  const maxTicks = Math.max(2, Math.floor(width / 64));
  const out: XTick[] = [];
  if (span < 75 * DAY) {
    const step = Math.ceil(span / DAY / maxTicks / 7) * 7 || 7;
    for (let t = t1; t >= t0; t -= step * DAY) {
      const d = new Date(t);
      out.unshift({ t, label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` });
    }
    return out;
  }
  const d0 = new Date(t0), d1 = new Date(t1);
  if (span < 550 * DAY) {
    const months = (d1.getUTCFullYear() - d0.getUTCFullYear()) * 12 + d1.getUTCMonth() - d0.getUTCMonth();
    const step = Math.max(1, Math.ceil(months / maxTicks));
    for (let y = d0.getUTCFullYear(), m = d0.getUTCMonth(); ; m += 1) {
      if (m > 11) { m = 0; y++; }
      const t = Date.UTC(y, m, 1);
      if (t > t1) break;
      if (t >= t0 && m % step === 0)
        out.push({ t, label: m === 0 ? String(y) : MONTHS[m] });
    }
    return out;
  }
  const years = d1.getUTCFullYear() - d0.getUTCFullYear();
  const step = [1, 2, 5, 10].find((s) => years / s <= maxTicks) ?? 10;
  for (let y = d0.getUTCFullYear(); y <= d1.getUTCFullYear(); y++) {
    const t = Date.UTC(y, 0, 1);
    if (t >= t0 && t <= t1 && y % step === 0) out.push({ t, label: step === 1 && years > 3 ? `’${String(y).slice(2)}` : String(y) });
  }
  return out;
}

/** index of the x value closest to t (xs ascending) */
export function nearest(xs: number[], t: number): number {
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] < t) lo = mid; else hi = mid;
  }
  return t - xs[lo] <= xs[hi] - t ? lo : hi;
}
