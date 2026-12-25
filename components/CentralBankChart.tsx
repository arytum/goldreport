"use client";
import { useState } from "react";
import { niceTicks } from "@/lib/chart";
import { num, usd } from "@/lib/format";
import { useWidth } from "./useWidth";

type Row = { year: number; tonnes: number; gold: number };
const GUTTER = 48;

export function CentralBankChart({ rows }: { rows: Row[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const plotW = Math.max(0, width - GUTTER);
  const band = plotW / rows.length;
  const barW = Math.min(36, Math.max(4, band - 6));
  const cx = (i: number) => band * (i + 0.5);
  const i = hover ?? rows.length - 1;

  // top panel: gold yearly average (line); bottom panel: tonnes (bars)
  const H1 = 110, H2 = 170, T = 8, B = 22;
  const gMax = Math.max(...rows.map((r) => r.gold)) * 1.08;
  const gTicks = niceTicks(0, gMax, 2);
  const gy = (v: number) => T + (H1 - T - 6) * (1 - v / gMax);
  const tMax = Math.max(...rows.map((r) => r.tonnes)) * 1.1;
  const tTicks = niceTicks(0, tMax, 3);
  const base = H1 + H2 - B;
  const ty = (v: number) => base - (H2 - B - T) * (v / tMax);
  const every = band < 30 ? 2 : 1;

  function move(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(rows.length - 1, Math.floor(((e.clientX - rect.left) / rect.width) * rows.length))));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
        <span className="text-ink-2">{rows[i].year}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-gold" /><span className="text-ink-2">Gold, yearly average</span> <span className="tnum font-semibold">{usd(rows[i].gold)}</span></span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-factor" /><span className="text-ink-2">Central bank buying</span> <span className="tnum font-semibold">{num(rows[i].tonnes)} tonnes</span></span>
      </div>
      <div ref={ref} style={{ height: H1 + H2 }} className="w-full select-none">
        {plotW > 0 && (
          <svg width={width} height={H1 + H2} role="img" aria-label="Central bank net gold purchases per year, with the average gold price for each year" className="block">
            {gTicks.filter((t) => t > 0).map((t) => (
              <g key={`g${t}`}>
                <line x1={0} x2={plotW} y1={gy(t)} y2={gy(t)} stroke="var(--grid)" />
                <text x={plotW + 6} y={gy(t) + 3.5} fontSize={11} fill="var(--ink-3)" className="tnum">${t >= 1000 ? `${t / 1000}k` : t}</text>
              </g>
            ))}
            <path d={rows.map((r, k) => `${k ? "L" : "M"}${cx(k).toFixed(1)},${gy(r.gold).toFixed(1)}`).join("")} fill="none" stroke="var(--gold)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {tTicks.filter((t) => t > 0).map((t) => (
              <g key={`t${t}`}>
                <line x1={0} x2={plotW} y1={ty(t)} y2={ty(t)} stroke="var(--grid)" />
                <text x={plotW + 6} y={ty(t) + 3.5} fontSize={11} fill="var(--ink-3)" className="tnum">{num(t)} t</text>
              </g>
            ))}
            {rows.map((r, k) => {
              const h = base - ty(r.tonnes);
              const x = cx(k) - barW / 2;
              const rad = Math.min(4, barW / 2, h);
              return (
                <path
                  key={r.year}
                  d={`M${x},${base}V${base - h + rad}Q${x},${base - h} ${x + rad},${base - h}H${x + barW - rad}Q${x + barW},${base - h} ${x + barW},${base - h + rad}V${base}Z`}
                  fill="var(--factor)" opacity={hover == null || hover === k ? 1 : 0.45}
                />
              );
            })}
            <line x1={0} x2={plotW} y1={base} y2={base} stroke="var(--axis)" />
            {rows.map((r, k) => (k % every === (rows.length - 1) % every ? (
              <text key={r.year} x={cx(k)} y={H1 + H2 - 6} fontSize={11} fill="var(--ink-3)" textAnchor="middle" className="tnum">{band < 44 ? `’${String(r.year).slice(2)}` : r.year}</text>
            ) : null))}
            {hover != null && (
              <>
                <line x1={cx(hover)} x2={cx(hover)} y1={T} y2={H1} stroke="var(--ink-3)" />
                <circle cx={cx(hover)} cy={gy(rows[hover].gold)} r={4.5} fill="var(--gold)" stroke="var(--surface)" strokeWidth={2} />
              </>
            )}
            <rect x={0} y={0} width={plotW} height={H1 + H2} fill="transparent" style={{ touchAction: "pan-y", cursor: "crosshair" }}
              onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)} onPointerCancel={() => setHover(null)} />
          </svg>
        )}
      </div>
    </div>
  );
}
