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

export function timeTicks(t0: number, t1: number, width: number, local = false): XTick[] {
  const span = t1 - t0;
  const maxTicks = Math.max(2, Math.floor(width / 64));
  const out: XTick[] = [];
  if (local) {
    // intraday: real timestamps, labelled in the viewer's own time zone
    if (span <= 2 * DAY) {
      const hours = span / 3600000;
      const step = [1, 2, 3, 4, 6, 12].find((s) => hours / s <= maxTicks) ?? 12;
      const d = new Date(t0);
      d.setMinutes(0, 0, 0);
      for (let t = d.getTime(); t <= t1; t += 3600000) {
        const h = new Date(t).getHours();
        if (t >= t0 && h % step === 0) out.push({ t, label: `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}` });
      }
      return out;
    }
    const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const step = Math.ceil(span / DAY / maxTicks);
    const d = new Date(t0);
    d.setHours(0, 0, 0, 0);
    for (let i = 0; d.getTime() <= t1; d.setDate(d.getDate() + 1), i++) {
      if (d.getTime() >= t0 && i % step === 0) out.push({ t: d.getTime(), label: `${WD[d.getDay()]} ${d.getDate()}` });
    }
    return out;
  }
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

export type OTick = { i: number; label: string };

/** x labels for a chart whose points are evenly spaced (closed-market time removed): each label sits on a real data point */
export function ordinalTicks(xs: number[], width: number, local = false): OTick[] {
  const n = xs.length;
  if (n < 2) return [];
  const t0 = xs[0], t1 = xs[n - 1], span = t1 - t0;
  const maxTicks = Math.max(2, Math.floor(width / 64));
  const out: OTick[] = [];
  const at = (t: number) => { let i = nearest(xs, t); if (xs[i] < t && i < n - 1) i++; return i; };
  if (local && span <= 2 * DAY) {
    // hour marks, only where the market was actually trading at that hour
    for (const k of timeTicks(t0, t1, width, true)) {
      const i = at(k.t);
      if (xs[i] - k.t <= 10 * 60000 && out[out.length - 1]?.i !== i) out.push({ i, label: k.label });
    }
    return out;
  }
  if (local) {
    const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const days: OTick[] = [];
    for (let i = 1; i < n; i++) {
      const d = new Date(xs[i]);
      if (d.getDate() !== new Date(xs[i - 1]).getDate()) days.push({ i, label: `${WD[d.getDay()]} ${d.getDate()}` });
    }
    const step = Math.ceil(days.length / maxTicks);
    return days.filter((_, k) => (days.length - 1 - k) % step === 0);
  }
  if (span < 75 * DAY) {
    const step = Math.max(5, Math.ceil(n / maxTicks / 5) * 5);
    for (let i = n - 1; i >= 0; i -= step) {
      const d = new Date(xs[i]);
      out.unshift({ i, label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` });
    }
    return out;
  }
  // months or years: put the label on the first trading day of each
  for (const k of timeTicks(t0, t1, width)) {
    const i = at(k.t);
    if (out[out.length - 1]?.i !== i) out.push({ i, label: k.label });
  }
  return out;
}
