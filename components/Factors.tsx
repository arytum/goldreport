"use client";
import { memo, useEffect, useMemo, useState } from "react";
import type { Factor, Report, Signal } from "@/lib/data";
import { CATEGORIES } from "@/lib/data";
import { factorValue, linkWords, monthLabel, num, pct, signed, ts, usd } from "@/lib/format";
import { TimeChart } from "./TimeChart";
import { SignalBadge } from "./SignalBadge";
import { CentralBankChart } from "./CentralBankChart";

const RANGES = [
  { id: "30Y", n: 9999 },
  { id: "10Y", n: 121 },
  { id: "5Y", n: 61 },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

function verdictText(f: Factor) {
  const { change6: c, z, signal, corrAll } = f.stats;
  if (c == null || z == null) return null;
  const amount = f.change === "pct" ? `${Math.abs(c).toFixed(1)}%` : `${Math.abs(c).toFixed(f.decimals)}${f.unit === "%" || f.unit === "pts" ? " points" : ""}`;
  const moved = c === 0 ? "was flat" : `${c > 0 ? "rose" : "fell"} ${amount}`;
  const size = Math.abs(z) <= 0.5 ? "about normal for it" : z > 0 ? (c > 0 ? "a bigger rise than usual" : "a smaller fall than usual") : c > 0 ? "a smaller rise than usual" : "a bigger fall than usual";
  const first = `Over the last six months it ${moved}, ${size}.`;
  if (signal === "mixed") return `${first} Its link to gold is too weak to call it either way.`;
  if (signal === "neutral") return `${first} Not enough of a move to count for or against gold.`;
  return `${first} It tends to move ${corrAll! > 0 ? "with" : "against"} gold, so that ${signal === "tailwind" ? "supports" : "weighs on"} the price.`;
}

function changeText(f: Factor) {
  const c = f.stats.change12;
  if (c == null) return "n/a";
  if (f.change === "pct") return pct(c);
  return `${signed(c, f.decimals)}${f.unit === "%" || f.unit === "pts" ? " pts" : ""}`;
}

type Props = Pick<Report, "months" | "gold" | "recession" | "factors" | "centralBanks"> & { cbSignal: Signal };

export function Factors({ months, gold, recession, factors, centralBanks, cbSignal }: Props) {
  const [cat, setCat] = useState<string>("All");
  const [range, setRange] = useState<RangeId>("30Y");

  // a link to a specific factor must always land, even if a filter is hiding it
  useEffect(() => {
    const onHash = () => {
      if (location.hash.startsWith("#f-")) {
        setCat("All");
        requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const n = RANGES.find((r) => r.id === range)!.n;
  const from = Math.max(0, months.length - n);
  const xs = useMemo(() => months.slice(from).map(ts), [months, from]);
  const labels = useMemo(() => months.slice(from).map(monthLabel), [months, from]);
  const goldS = useMemo(() => gold.slice(from), [gold, from]);
  const shade = useMemo(() => recession.slice(from), [recession, from]);

  const cats = ["All", ...CATEGORIES];
  const shown = cat === "All" ? CATEGORIES : CATEGORIES.filter((c) => c === cat);

  return (
    <div>
      <div className="sticky top-[52px] z-20 -mx-4 border-b border-line bg-page/90 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="no-scrollbar -mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1" role="group" aria-label="Filter by category">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${cat === c ? "border-ink bg-ink text-page" : "border-line bg-surface text-ink-2 hover:text-ink"}`}
              >
                {c}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Chart range" className="inline-flex shrink-0 rounded-full bg-mute-bg p-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                aria-pressed={range === r.id}
                className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${range === r.id ? "bg-surface text-ink shadow-sm" : "text-ink-2"}`}
              >
                {r.id}
              </button>
            ))}
          </div>
        </div>
      </div>

      {shown.map((c) => (
        <div key={c} className="mt-10">
          <h3 className="font-display text-[24px] font-medium">{c}</h3>
          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            {factors.filter((f) => f.category === c).map((f) => (
              <FactorCard key={f.id} f={f} from={from} xs={xs} labels={labels} gold={goldS} shade={shade} />
            ))}
            {c === "Buyers" && <CentralBankCard cb={centralBanks} signal={cbSignal} />}
          </div>
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-3">{label}</div>
      <div className="tnum mt-0.5 text-[17px] font-semibold">{value}</div>
      {sub && <div className="text-[12px] leading-snug text-ink-2">{sub}</div>}
    </div>
  );
}

const FactorCard = memo(function FactorCard({ f, from, xs, labels, gold, shade }: { f: Factor; from: number; xs: number[]; labels: string[]; gold: number[]; shade: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const ys = useMemo(() => f.values.slice(from), [f, from]);
  const lw = linkWords(f.stats.corrAll);
  const verdict = verdictText(f);
  const s = f.stats;
  const lastIdx = useMemo(() => { let i = ys.length - 1; while (i > 0 && ys[i] == null) i--; return i; }, [ys]);
  const i = hover ?? lastIdx;
  const fv = ys[i];
  const axisFmt = (v: number) => {
    const a = Math.abs(v);
    const body = a >= 10000 ? `${(v / 1000).toFixed(0)}k` : a >= 1000 ? `${(v / 1000).toFixed(1)}k` : a >= 100 ? v.toFixed(0) : Number(v.toFixed(2)).toString();
    return f.unit === "%" ? `${body}%` : f.unit.startsWith("$") ? `$${body}` : body;
  };

  return (
    <article id={`f-${f.id}`} className="scroll-mt-32 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-[19px] leading-tight font-semibold">{f.name}</h4>
          <div className="mt-0.5 text-[13px] text-ink-2">{f.series}</div>
        </div>
        <SignalBadge signal={s.signal} />
      </header>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{f.why}</p>

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
        <Stat label="Now" value={factorValue(s.latest, f.unit, f.decimals)} sub={`${changeText(f)} in 12 months`} />
        <Stat label="Link to gold" value={`${lw.strength}${s.corrAll != null ? ` (${signed(s.corrAll)})` : ""}`} sub={lw.detail} />
        {s.goldWhenUp != null && s.goldWhenDown != null ? (
          <>
            <Stat label="Gold, in years it rose" value={pct(s.goldWhenUp)} sub="average 12-month gold return" />
            <Stat label="Gold, in years it fell" value={pct(s.goldWhenDown)} sub="average 12-month gold return" />
          </>
        ) : (
          <div className="col-span-2 text-[13px] text-ink-2">
            This has risen in {s.monthsUp} of {s.monthsUp + s.monthsDown} rolling 12-month periods, so there is no meaningful &ldquo;falling&rdquo; case to compare.
          </div>
        )}
      </div>

      {verdict && (
        <p className="mt-4 rounded-xl bg-mute-bg px-3.5 py-3 text-[14px] leading-relaxed text-ink-2">
          <strong className="font-semibold text-ink">Today: </strong>{verdict}
        </p>
      )}

      <div className="mt-4 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
          <span className="text-ink-2">{labels[i]}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-gold" /><span className="text-ink-2">Gold</span> <span className="tnum font-semibold">{usd(gold[i])}</span></span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-factor" /><span className="text-ink-2">{f.name}</span> <span className="tnum font-semibold">{fv != null ? factorValue(fv, f.unit, f.decimals) : "no data"}</span></span>
        </div>
        <TimeChart xs={xs} ys={gold} color="var(--gold)" height={120} log showX={false} fmt={(v) => (v >= 1000 ? `$${v / 1000}k` : `$${v}`)} hover={hover} onHover={setHover} shade={shade} label={`Gold price since ${labels[0]}`} />
        <TimeChart xs={xs} ys={ys} color="var(--factor)" height={150} fmt={axisFmt} hover={hover} onHover={setHover} shade={shade} label={`${f.series} since ${labels[0]}`} />
      </div>
      <footer className="mt-2 text-[12px] text-ink-3">
        Source: {f.source}. Data from {monthLabel(s.since)} to {monthLabel(s.latestMonth)}.
      </footer>
    </article>
  );
});

function CentralBankCard({ cb, signal }: { cb: Report["centralBanks"]; signal: Signal }) {
  const rows = cb.rows;
  const last = rows[rows.length - 1];
  const peak = rows.reduce((a, r) => (r.tonnes > a.tonnes ? r : a));
  const early = rows.filter((r) => r.year <= 2021);
  const late = rows.filter((r) => r.year >= 2022);
  const avg = (a: typeof rows) => a.reduce((s, r) => s + r.tonnes, 0) / a.length;
  return (
    <article id="f-central-banks" className="scroll-mt-32 rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:col-span-2">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-[19px] leading-tight font-semibold">Central bank buying</h4>
          <div className="mt-0.5 text-[13px] text-ink-2">Net gold purchases by central banks, tonnes per year</div>
        </div>
        <SignalBadge signal={signal} />
      </header>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink-2">
        Through the 1990s and 2000s central banks were net sellers of gold. They turned into buyers in 2010, and after Western governments froze
        Russia&rsquo;s currency reserves in 2022 their buying roughly doubled as countries such as China, Poland, Turkey and India moved
        reserves out of dollars. This is the main reason gold rose from 2022 to early 2026 even while interest rates were climbing, which would
        normally have pushed it down.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 sm:grid-cols-4">
        <Stat label={`${last.year}`} value={`${num(last.tonnes)} t`} sub="latest full year" />
        <Stat label="Record year" value={`${num(peak.tonnes)} t`} sub={`${peak.year}`} />
        <Stat label={`${early[0].year} to 2021`} value={`${num(avg(early))} t`} sub="average per year" />
        <Stat label={`2022 to ${last.year}`} value={`${num(avg(late))} t`} sub="average per year" />
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <CentralBankChart rows={rows} />
      </div>
      <footer className="mt-2 text-[12px] text-ink-3">Source: {cb.source}. Annual figures as published in each year&rsquo;s report; the Council revises them later, so other sources can differ by a few tonnes. The current year is added once its full-year report is out.</footer>
    </article>
  );
}
