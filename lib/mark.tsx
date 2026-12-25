// The gold bar mark as plain inline-styled SVG, for generated images.
export function Mark({ size, radius = 0.25 }: { size: number; radius?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <rect width="24" height="24" rx={24 * radius} fill="#d9a21b" />
      <path d="M8.6 8.2h6.8l1.5 3.3H7.1z" fill="#1b1a17" fillOpacity={0.55} stroke="#1b1a17" strokeOpacity={0.55} strokeWidth={1.2} strokeLinejoin="round" />
      <path d="M6.4 12.9h11.2l2 4.9H4.4z" fill="#1b1a17" stroke="#1b1a17" strokeWidth={1.2} strokeLinejoin="round" />
    </svg>
  );
}
