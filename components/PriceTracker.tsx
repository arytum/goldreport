"use client";
import { useEffect, useMemo, useState } from "react";
import { dayLabel, monthLabel, pct, ts, usd } from "@/lib/format";
import { TimeChart } from "./TimeChart";
import { Change, signedUsd, toggleDollars, useDollars } from "./Change";

type Props = {
  months: string[];
  gold: number[];
  goldReal: number[];
  recession: number[];
  daily: [string, number][];
  last: number;
  prev: number;
  lastDate: string;
  athDaily: number;
  athDate: string;
};

const RANGES = [
  { id: "1D", intraday: "1d" },
  { id: "1W", intraday: "1w" },
  { id: "1M", days: 31 },
  { id: "6M", days: 183 },
  { id: "1Y", days: 366 },
  { id: "5Y", days: 5 * 366 },
  { id: "10Y", months: 121 },
  { id: "30Y", months: 9999 },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

export function PriceTracker(p: Props) {
  const [range, setRange] = useState<RangeId>("30Y");
  const [real, setReal] = useState(false);
  const inDollars = useDollars();
  const [hover, setHover] = useState<number | null>(null);
  const [live, setLive] = useState<{ price: number; prev: number; time: number } | null>(null);

  useEffect(() => {
    let stop = false;
    const load = () =>
      fetch("/api/spot")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (!stop && j && typeof j.price === "number") setLive(j); })
        .catch(() => {});
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    return () => { stop = true; clearInterval(id); };
  }, []);

  // intraday points for 1D / 1W, fetched when first needed and refreshed while in view
  const [intra, setIntra] = useState<Record<string, [number, number][] | "error">>({});
  const intraKey = range === "1D" ? "1d" : range === "1W" ? "1w" : null;
  useEffect(() => {
    if (!intraKey) return;
    let stop = false;
    const load = () =>
      fetch(`/api/intraday?range=${intraKey}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (!stop) setIntra((m) => ({ ...m, [intraKey]: j?.points?.length > 1 ? j.points : m[intraKey] ?? "error" })); })
        .catch(() => { if (!stop) setIntra((m) => ({ ...m, [intraKey]: m[intraKey] ?? "error" })); });
    load();
    const id = setInterval(load, 2 * 60 * 1000);
    return () => { stop = true; clearInterval(id); };
  }, [intraKey]);

  const price = live?.price ?? p.last;
  const prev = live?.prev ?? p.prev;
  const dayChange = (price / prev - 1) * 100;
  const asOf = live
    ? new Date(live.time).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : dayLabel(p.lastDate);

  const long = range === "10Y" || range === "30Y";
  const s = useMemo(() => {
    const r = RANGES.find((x) => x.id === range)!;
    if ("intraday" in r) {
      const pts = intra[r.intraday];
      if (!pts || pts === "error") return { labels: [], xs: [], ys: [], shade: undefined, state: pts === "error" ? "error" : "loading" };
      const fmt = new Intl.DateTimeFormat("en-US", r.id === "1D"
        ? { hour: "numeric", minute: "2-digit" }
        : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      return { labels: pts.map(([t]) => fmt.format(t)), xs: pts.map(([t]) => t), ys: pts.map(([, v]) => v), shade: undefined, localTime: true };
    }
    if ("months" in r) {
      const from = Math.max(0, p.months.length - r.months);
      const labels = p.months.slice(from);
      // end the line at the current price so it agrees with the headline and tiles
      const ys = (real ? p.goldReal : p.gold).slice(from);
      ys[ys.length - 1] = real ? (ys[ys.length - 1] * price) / p.gold[p.gold.length - 1] : price;
      const text = labels.map(monthLabel);
      text[text.length - 1] = "Now";
      return {
        labels: text,
        xs: labels.map(ts),
        ys,
        shade: p.recession.slice(from),
      };
    }
    const rows = [...p.daily];
    if (live) {
      const d = new Date(live.time).toISOString().slice(0, 10);
      if (d > rows[rows.length - 1][0]) rows.push([d, live.price]);
      else rows[rows.length - 1] = [rows[rows.length - 1][0], live.price];
    }
    const cut = ts(rows[rows.length - 1][0]) - r.days * 86400000;
    const sel = rows.filter(([d]) => ts(d) >= cut);
    return { labels: sel.map(([d]) => dayLabel(d)), xs: sel.map(([d]) => ts(d)), ys: sel.map(([, v]) => v), shade: undefined };
  }, [range, real, live, p, price, intra]);

  const first = s.ys[0], end = s.ys[s.ys.length - 1];
  const periodChange = (end / first - 1) * 100;
  const hi = hover != null && hover < s.ys.length ? hover : null;
  const up = dayChange >= 0;
  const intraday = intraKey != null;
  const note = range === "1D" ? "5-minute prices over the last 24 hours of trading, in your local time; closed hours are left out"
    : range === "1W" ? "30-minute prices over the last 7 days, in your local time; closed hours and the weekend are left out"
    : long ? (real ? "Monthly average, in today's dollars; latest point is the current price" : "Monthly average; latest point is the current price")
    : "Daily close on trading days; weekends and holidays are left out";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <div className="text-[13px] font-medium uppercase tracking-wider text-ink-2">Gold, US dollars per troy ounce</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[52px] leading-none font-medium tracking-tight sm:text-[68px]">{usd(price, 2)}</span>
            <button
              type="button" onClick={toggleDollars} title={inDollars ? "Show as a percentage" : "Show in dollars"}
              aria-label={`${pct(dayChange, 2)} today, or ${signedUsd(price - prev, 2)} per ounce. Tap to switch between percent and dollars.`}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[15px] font-semibold hover:opacity-80 ${up ? "bg-good-bg text-good" : "bg-bad-bg text-bad"}`}
            >
              <span aria-hidden>{up ? "▲" : "▼"}</span>
              {inDollars ? signedUsd(price - prev, 2) : pct(dayChange, 2)} <span className="font-normal">today</span>
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[13px] text-ink-2">
            {live && <span className="relative inline-flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-good" /></span>}
            <span>{live ? "Live" : "Last close"} · COMEX futures · {asOf}</span>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Time range" className="inline-flex rounded-full bg-mute-bg p-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => { setRange(r.id); setHover(null); }}
                aria-pressed={range === r.id}
                className={`min-w-[35px] rounded-full px-2 py-1.5 text-[13px] sm:min-w-[44px] sm:px-3 font-semibold transition-colors ${range === r.id ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}
              >
                {r.id}
              </button>
            ))}
          </div>
          {long && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
              <input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} className="h-4 w-4 accent-[var(--gold)]" />
              Adjust for inflation
            </label>
          )}
        </div>

        {s.ys.length < 2 ? (
          <div className="mt-4 flex h-[364px] items-center justify-center text-center text-[14px] text-ink-2">
            {"state" in s && s.state === "error" ? "Intraday prices are unavailable right now. Try again in a few minutes, or pick a longer range." : "Loading prices…"}
          </div>
        ) : (
          <>
            <div className="mt-4 flex min-h-[44px] flex-wrap items-baseline justify-between gap-x-4 text-[13px] text-ink-2" aria-live="off">
              {hi != null ? (
                <span><span className="text-ink-2">{s.labels[hi]}</span> <span className="tnum ml-1 text-[20px] font-semibold text-ink">{usd(s.ys[hi], long ? 0 : 2)}</span></span>
              ) : (
                <span>
                  <Change percent={periodChange} amount={end - first} digits={intraday ? 2 : 1} amountDigits={long ? 0 : 2} className={`tnum text-[20px] font-semibold ${periodChange >= 0 ? "text-good" : "text-bad"}`} />
                  <span className="ml-2">{s.labels[0]} to {s.labels[s.labels.length - 1]}</span>
                </span>
              )}
              <span className="hidden sm:inline">{note}{s.shade ? " · shaded: US recessions" : ""}</span>
            </div>

            <TimeChart
              xs={s.xs} ys={s.ys} color="var(--gold)" height={320} log={long && !real} area areaColor="var(--gold-soft)"
              fmt={(v) => (long && v >= 1000 ? `$${v / 1000}k` : usd(v))}
              hover={hi} onHover={setHover} shade={s.shade} localTime={intraday} ordinal={!long} gapMs={range === "1D" ? 20 * 60000 : range === "1W" ? 2 * 3600000 : undefined}
              label={`Gold price, ${range} range, from ${usd(first)} to ${usd(end)}`}
            />
          </>
        )}
        <p className="mt-2 text-[12px] text-ink-3 sm:hidden">{note}.{s.shade ? " Shaded bands are US recessions." : ""} Drag across the chart to read values.</p>
      </div>
    </div>
  );
}
