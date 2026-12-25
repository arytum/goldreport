// Gold bar mark: a gold tile with a dark ingot. Shared by the header; the same
// shapes are used in app/icon.svg, app/apple-icon.tsx and app/opengraph-image.tsx.
export const BAR_TOP = "M8.6 8.2h6.8l1.5 3.3H7.1z";
export const BAR_FRONT = "M6.4 12.9h11.2l2 4.9H4.4z";

export function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--gold)" />
      <path d={BAR_TOP} fill="var(--logo-ink)" fillOpacity={0.55} stroke="var(--logo-ink)" strokeOpacity={0.55} strokeWidth={1.2} strokeLinejoin="round" />
      <path d={BAR_FRONT} fill="var(--logo-ink)" stroke="var(--logo-ink)" strokeWidth={1.2} strokeLinejoin="round" />
    </svg>
  );
}
