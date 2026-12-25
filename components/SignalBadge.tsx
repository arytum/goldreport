import type { Signal } from "@/lib/data";

const MAP: Record<Signal, { icon: string; label: string; cls: string }> = {
  tailwind: { icon: "▲", label: "Supporting gold", cls: "bg-good-bg text-good" },
  headwind: { icon: "▼", label: "Weighing on gold", cls: "bg-bad-bg text-bad" },
  neutral: { icon: "●", label: "Neutral right now", cls: "bg-mute-bg text-ink-2" },
  mixed: { icon: "○", label: "No reliable link", cls: "bg-mute-bg text-ink-2" },
};

export function SignalBadge({ signal, short }: { signal: Signal; short?: boolean }) {
  const s = MAP[signal];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap ${s.cls}`}>
      <span aria-hidden className="text-[9px]">{s.icon}</span>
      {short ? s.label.split(" ")[0] : s.label}
    </span>
  );
}
