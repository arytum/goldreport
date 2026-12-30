"use client";
import { useSyncExternalStore } from "react";
import { pct, usd } from "@/lib/format";

// One shared switch: dollars by default; tapping any price change flips every one on the page between dollars and percent.
let dollars = true;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function toggleDollars() { dollars = !dollars; subs.forEach((f) => f()); }
export function useDollars() { return useSyncExternalStore(subscribe, () => dollars, () => true); }

/** "+$1,234" / "−$12.30" */
export function signedUsd(v: number, digits = 0) {
  return `${v < 0 ? "−" : "+"}${usd(Math.abs(v), digits)}`;
}

type Props = {
  /** change in percent */
  percent: number;
  /** the same change in dollars per ounce */
  amount: number;
  digits?: number;
  amountDigits?: number;
  className?: string;
};

export function Change({ percent, amount, digits = 1, amountDigits = 0, className = "" }: Props) {
  const d = useDollars();
  return (
    <button
      type="button"
      onClick={toggleDollars}
      title={d ? "Show as a percentage" : "Show in dollars"}
      aria-label={`${pct(percent, digits)}, or ${signedUsd(amount, amountDigits)} per ounce. Tap to switch between percent and dollars.`}
      className={`cursor-pointer rounded-md underline decoration-dotted decoration-1 underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] ${className}`}
    >
      {d ? signedUsd(amount, amountDigits) : pct(percent, digits)}
    </button>
  );
}
