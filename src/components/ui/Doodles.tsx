/** Decorative hand-drawn bits. All are aria-hidden: they carry no meaning. */
export function Flower({ className = "", petal = "#e5d27a", centre = "#73543e" }: { className?: string; petal?: string; centre?: string }) {
  const angles = [0, 60, 120, 180, 240, 300];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {angles.map((a) => (
        <ellipse key={a} cx="32" cy="16" rx="9" ry="13" fill={petal} opacity="0.92" transform={`rotate(${a} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="8" fill={centre} />
    </svg>
  );
}

export function Squiggle({ className = "", colour = "#d98a96" }: { className?: string; colour?: string }) {
  return (
    <svg viewBox="0 0 200 12" className={className} aria-hidden="true" fill="none" stroke={colour} strokeWidth="3" strokeLinecap="round">
      <path d="M3 6c8-7 14 7 22 0s14 7 22 0 14 7 22 0 14 7 22 0 14 7 22 0 14 7 22 0 14 7 22 0 14 7 19 0" />
    </svg>
  );
}

export function Sprig({ className = "", colour = "#9ba58a" }: { className?: string; colour?: string }) {
  return (
    <svg viewBox="0 0 60 120" className={className} aria-hidden="true" fill="none" stroke={colour} strokeWidth="2.5" strokeLinecap="round">
      <path d="M30 118C28 80 32 50 30 8" />
      <path d="M30 96c-14-2-20-12-22-22 14 2 22 8 22 22Z" fill={colour} fillOpacity=".35" />
      <path d="M31 74c14-2 20-12 22-22-14 2-22 8-22 22Z" fill={colour} fillOpacity=".35" />
      <path d="M30 52c-13-2-19-11-21-20 13 2 21 7 21 20Z" fill={colour} fillOpacity=".35" />
      <path d="M31 30c12-2 17-10 19-18-12 2-19 7-19 18Z" fill={colour} fillOpacity=".35" />
    </svg>
  );
}
