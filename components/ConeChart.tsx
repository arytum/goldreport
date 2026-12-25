"use client";
import { useState } from "react";
import type { ConeRow } from "@/lib/data";
import { niceTicks } from "@/lib/chart";
import { usd } from "@/lib/format";
import { useWidth } from "./useWidth";

type Props = { history: { label: string; v: number }[]; cone: ConeRow[]; futureLabels: string[] };
const GUTTER = 48, H = 320, T = 10, B = 24;

export function ConeChart({ history, cone, futureLabels }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const plotW = Math.max(0, width - GUTTER);
  const nH = history.length - 1; // history ends at "today" = cone month 0
  const total = nH + cone.length - 1;
  const x = (k: number) => (k / total) * plotW; // k counts months from start of history
  const all = [...history.map((h) => h.v), ...cone.map((c) => c.p10), ...cone.map((c) => c.p90)];
  const lo = Math.min(...all) * 0.94, hi = Math.max(...all) * 1.04;
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const ticks = niceTicks(lo, hi, 4);
  const line = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join("");
  const bandPath = (top: keyof ConeRow, bot: keyof ConeRow) =>
    line(cone.map((c) => [x(nH + c.m), y(c[top])])) + cone.slice().reverse().map((c) => `L${x(nH + c.m).toFixed(1)},${y(c[bot]).toFixed(1)}`).join("") + "Z";

  function move(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(total, Math.round(((e.clientX - rect.left) / rect.width) * total))));
  }
  const k = hover ?? nH + 12;
  const fut = k > nH ? cone[k - nH] : null;

  return (
    <div>
      <div className="flex min-h-[44px] flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px] text-ink-2">
        {fut ? (
          <>
            <span>{futureLabels[fut.m]} <span className="text-ink-3">(in {fut.m} {fut.m === 1 ? "month" : "months"})</span></span>
            <span>Midpoint <span className="tnum text-[17px] font-semibold text-ink">{usd(fut.p50)}</span></span>
            <span>Likely range <span className="tnum font-semibold text-ink">{usd(fut.p25)} to {usd(fut.p75)}</span></span>
            <span>Wide range <span className="tnum font-semibold text-ink">{usd(fut.p10)} to {usd(fut.p90)}</span></span>
          </>
        ) : (
          <span>{history[k].label} <span className="tnum ml-1 text-[17px] font-semibold text-ink">{usd(history[k].v)}</span></span>
        )}
      </div>
      <div ref={ref} style={{ height: H }} className="w-full select-none">
        {plotW > 0 && (
          <svg width={width} height={H} role="img" aria-label="Gold price over the last two years followed by a fan of possible prices for the next two years" className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={plotW} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
                <text x={plotW + 6} y={y(t) + 3.5} fontSize={11} fill="var(--ink-3)" className="tnum">${(t / 1000).toFixed(1)}k</text>
              </g>
            ))}
            <line x1={0} x2={plotW} y1={H - B} y2={H - B} stroke="var(--axis)" />
            <path d={bandPath("p90", "p10")} fill="var(--gold)" opacity={0.14} />
            <path d={bandPath("p75", "p25")} fill="var(--gold)" opacity={0.2} />
            <path d={line(cone.map((c) => [x(nH + c.m), y(c.p50)]))} fill="none" stroke="var(--gold)" strokeWidth={2} strokeDasharray="5 5" />
            <path d={line(history.map((h, i) => [x(i), y(h.v)]))} fill="none" stroke="var(--gold)" strokeWidth={2} strokeLinejoin="round" />
            <line x1={x(nH)} x2={x(nH)} y1={T} y2={H - B} stroke="var(--axis)" />
            <circle cx={x(nH)} cy={y(history[nH].v)} r={4.5} fill="var(--gold)" stroke="var(--surface)" strokeWidth={2} />
            <text x={x(nH) - 6} y={T + 10} fontSize={11} fill="var(--ink-2)" textAnchor="end">Today</text>
            <text x={x(nH) + 6} y={T + 10} fontSize={11} fill="var(--ink-2)">Possible paths →</text>
            {(plotW < 420 ? [0, nH, total] : [0, 12, nH, nH + 12, total]).map((m) => (
              <text key={m} x={x(m)} y={H - 6} fontSize={11} fill="var(--ink-3)" textAnchor={m === 0 ? "start" : m === total ? "end" : "middle"}>
                {m <= nH ? history[m].label : futureLabels[m - nH]}
              </text>
            ))}
            {hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--ink-3)" />}
            {hover != null && hover <= nH && <circle cx={x(hover)} cy={y(history[hover].v)} r={4.5} fill="var(--gold)" stroke="var(--surface)" strokeWidth={2} />}
            <rect x={0} y={0} width={plotW} height={H} fill="transparent" style={{ touchAction: "pan-y", cursor: "crosshair" }}
              onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)} onPointerCancel={() => setHover(null)} />
          </svg>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-2">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-gold" /> Actual price</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-gold" /> Midpoint</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-gold opacity-40" /> Likely range (half of outcomes)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-gold opacity-20" /> Wide range (8 in 10 outcomes)</span>
      </div>
    </div>
  );
}
