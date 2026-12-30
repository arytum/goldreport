"use client";
import { useMemo } from "react";
import { logTicks, nearest, niceTicks, ordinalTicks, timeTicks } from "@/lib/chart";
import { useWidth } from "./useWidth";

type Props = {
  xs: number[];
  ys: (number | null)[];
  color: string;
  height: number;
  log?: boolean;
  area?: boolean;
  /** fill colour for the area, defaults to a tint of `color` */
  areaColor?: string;
  fmt: (v: number) => string;
  hover: number | null;
  onHover: (i: number | null) => void;
  /** 1 where the background should be shaded (recessions) */
  shade?: number[];
  showX?: boolean;
  /** x values are real timestamps to label in the viewer's time zone */
  localTime?: boolean;
  /** space points evenly so time with no data (market closed) takes no room */
  ordinal?: boolean;
  /** with `ordinal`, mark a session boundary where neighbouring points are further apart than this */
  gapMs?: number;
  label: string;
};

const GUTTER = 48;
const TOP = 8;

export function TimeChart({ xs, ys, color, height, log, area, areaColor, fmt, hover, onHover, shade, showX = true, localTime, ordinal, gapMs, label }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const bottom = showX ? 22 : 6;
  const plotW = Math.max(0, width - GUTTER);
  const plotH = height - TOP - bottom;

  const g = useMemo(() => {
    const vals = ys.filter((v): v is number => v != null);
    if (!vals.length || plotW <= 0) return null;
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (lo === hi) { lo -= 1; hi += 1; }
    const useLog = !!log && lo > 0 && hi / lo > 2.5;
    let ticks: number[];
    if (useLog) {
      lo /= 1.06; hi *= 1.06;
      ticks = logTicks(lo, hi);
    } else {
      const pad = (hi - lo) * 0.08;
      lo = lo >= 0 && lo - pad < 0 ? 0 : lo - pad;
      hi += pad;
      ticks = niceTicks(lo, hi, plotH < 120 ? 2 : 3);
    }
    const t0 = xs[0], t1 = xs[xs.length - 1];
    const n = xs.length;
    const x = ordinal
      ? (i: number) => (i / (n - 1 || 1)) * plotW
      : (i: number) => ((xs[i] - t0) / (t1 - t0 || 1)) * plotW;
    const y = useLog
      ? (v: number) => TOP + plotH - ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * plotH
      : (v: number) => TOP + plotH - ((v - lo) / (hi - lo)) * plotH;

    // line path, broken at gaps
    let d = "", areaD = "", open = false, startX = 0, lastX = 0;
    const base = TOP + plotH;
    for (let i = 0; i < xs.length; i++) {
      const v = ys[i];
      if (v == null) {
        if (open) { areaD += `L${lastX.toFixed(1)},${base}L${startX.toFixed(1)},${base}Z`; open = false; }
        continue;
      }
      const px = x(i), py = y(v);
      if (!open) { d += `M${px.toFixed(1)},${py.toFixed(1)}`; areaD += `M${px.toFixed(1)},${py.toFixed(1)}`; startX = px; open = true; }
      else { d += `L${px.toFixed(1)},${py.toFixed(1)}`; areaD += `L${px.toFixed(1)},${py.toFixed(1)}`; }
      lastX = px;
    }
    if (open) areaD += `L${lastX.toFixed(1)},${base}L${startX.toFixed(1)},${base}Z`;

    const bands: [number, number][] = [];
    if (shade) {
      let s = -1;
      for (let i = 0; i <= xs.length; i++) {
        if (i < xs.length && shade[i]) { if (s < 0) s = i; }
        else if (s >= 0) { bands.push([x(s), x(Math.min(i, xs.length - 1))]); s = -1; }
      }
    }
    const zero = !useLog && lo < 0 && hi > 0 ? y(0) : null;
    // x labels as pixel positions, dropping any that would collide with the one before
    const raw = ordinal
      ? ordinalTicks(xs, plotW, localTime).map((t) => ({ px: x(t.i), label: t.label }))
      : timeTicks(t0, t1, plotW, localTime).map((t) => ({ px: ((t.t - t0) / (t1 - t0 || 1)) * plotW, label: t.label }));
    const xt: { px: number; label: string }[] = [];
    for (const t of raw) if (!xt.length || t.px - xt[xt.length - 1].px >= 46) xt.push(t);
    const breaks: number[] = [];
    if (ordinal && gapMs) for (let i = 1; i < n; i++) if (xs[i] - xs[i - 1] > gapMs) breaks.push((x(i - 1) + x(i)) / 2);
    return { x, y, d, areaD, ticks, bands, zero, xt, breaks };
  }, [xs, ys, log, plotW, plotH, shade, localTime, ordinal, gapMs]);

  function move(e: React.PointerEvent<SVGRectElement>) {
    if (!g) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onHover(ordinal ? Math.round(f * (xs.length - 1)) : nearest(xs, xs[0] + f * (xs[xs.length - 1] - xs[0])));
  }

  const hv = hover != null && hover < xs.length ? ys[hover] : null;

  return (
    <div ref={ref} style={{ height }} className="relative w-full select-none">
      {g && (
        <svg width={width} height={height} role="img" aria-label={label} className="block overflow-visible">
          {g.bands.map(([a, b], i) => (
            <rect key={i} x={a} y={TOP} width={Math.max(1, b - a)} height={plotH} fill="var(--shade)" />
          ))}
          {g.ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={plotW} y1={g.y(t)} y2={g.y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={plotW + 6} y={g.y(t) + 3.5} fontSize={11} fill="var(--ink-3)" className="tnum">{fmt(t)}</text>
            </g>
          ))}
          {g.zero != null && <line x1={0} x2={plotW} y1={g.zero} y2={g.zero} stroke="var(--axis)" strokeWidth={1} />}
          {showX && (
            <>
              <line x1={0} x2={plotW} y1={TOP + plotH} y2={TOP + plotH} stroke="var(--axis)" strokeWidth={1} />
              {g.xt.map((t) => {
                const px = t.px;
                if (px < 14 || px > plotW - 14) return null;
                return (
                  <text key={px} x={px} y={height - 5} fontSize={11} fill="var(--ink-3)" textAnchor="middle" className="tnum">{t.label}</text>
                );
              })}
            </>
          )}
          {g.breaks.map((b) => (
            <line key={b} x1={b} x2={b} y1={TOP} y2={TOP + plotH} stroke="var(--axis)" strokeWidth={1} strokeDasharray="2 4" />
          ))}
          {area && <path d={g.areaD} fill={areaColor ?? color} opacity={areaColor ? 1 : 0.1} />}
          <path d={g.d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {hover != null && hover < xs.length && (
            <>
              <line x1={g.x(hover)} x2={g.x(hover)} y1={TOP} y2={TOP + plotH} stroke="var(--ink-3)" strokeWidth={1} />
              {hv != null && <circle cx={g.x(hover)} cy={g.y(hv)} r={4.5} fill={color} stroke="var(--surface)" strokeWidth={2} />}
            </>
          )}
          <rect
            x={0} y={0} width={plotW} height={height} fill="transparent"
            style={{ touchAction: "pan-y", cursor: "crosshair" }}
            onPointerMove={move} onPointerDown={move}
            onPointerLeave={() => onHover(null)} onPointerCancel={() => onHover(null)}
          />
        </svg>
      )}
    </div>
  );
}
