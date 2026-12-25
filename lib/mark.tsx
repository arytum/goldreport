// The gold bar mark: a shaded gold ingot on a white tile. One drawing shared by
// the header logo and the generated icons; app/icon.svg is a static copy.
export function Mark({ size, radius = 0.25, border = false, id = "gb", className }: { size?: number; radius?: number; border?: boolean; id?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="1" stopColor="#f7cd52" />
        </linearGradient>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b92e" />
          <stop offset="1" stopColor="#c98a0c" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c58a10" />
          <stop offset="1" stopColor="#996404" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx={24 * radius} fill="#ffffff" />
      {border && <rect x="0.5" y="0.5" width="23" height="23" rx={24 * radius - 0.5} fill="none" stroke="#000000" strokeOpacity="0.12" />}
      {/* right side, front face, top face */}
      <path d="M16.2 13.2 19.4 9.2 21.4 14.2 18.6 18.6z" fill={`url(#${id}-side)`} />
      <path d="M5.2 13.2h11l2.4 5.4H2.8z" fill={`url(#${id}-front)`} />
      <path d="M8.6 9.2h10.8l-3.2 4H5.2z" fill={`url(#${id}-top)`} />
      {/* shine */}
      <path d="M6.6 14.4h2.2l-1.3 3H5.3z" fill="#ffffff" fillOpacity="0.45" />
      <path d="M9.9 9.9h3.4l-1.9 2.4H8z" fill="#ffffff" fillOpacity="0.5" />
    </svg>
  );
}
