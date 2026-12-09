/** Original AeroPulse Air mark: a pulse line that climbs like a take-off path. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="var(--navy-800)" />
      <path
        d="M5 20h6l2.5-6 3.5 9 3-11 2 4h5"
        fill="none"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="27" cy="9" r="2.4" fill="var(--accent)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo__text">
        AeroPulse <span className="logo__air">Air</span>
      </span>
    </span>
  );
}
