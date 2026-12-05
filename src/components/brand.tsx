/** ROTAS Awards mark: a five-point star inside a laurel ring. Original artwork. */
export function Mark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3DC9A" />
          <stop offset="0.5" stopColor="#C9A24A" />
          <stop offset="1" stopColor="#9C7A2C" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill="none" stroke="url(#rg)" strokeWidth="1.5" />
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (-200 + i * 18) * (Math.PI / 180);
        const b = (20 - i * 18) * (Math.PI / 180);
        return (
          <g key={i} fill="url(#rg)">
            <ellipse cx={24 + 17 * Math.cos(a)} cy={24 + 17 * Math.sin(a)} rx="2.6" ry="1.2"
              transform={`rotate(${(a * 180) / Math.PI + 60} ${24 + 17 * Math.cos(a)} ${24 + 17 * Math.sin(a)})`} />
            <ellipse cx={24 + 17 * Math.cos(b)} cy={24 + 17 * Math.sin(b)} rx="2.6" ry="1.2"
              transform={`rotate(${(b * 180) / Math.PI - 60} ${24 + 17 * Math.cos(b)} ${24 + 17 * Math.sin(b)})`} />
          </g>
        );
      })}
      <path
        d="M24 11.5l3.4 7.6 8.3.8-6.3 5.5 1.9 8.1L24 29.3l-7.3 4.2 1.9-8.1-6.3-5.5 8.3-.8z"
        fill="url(#rg)"
      />
    </svg>
  );
}

export function Wordmark({ light = true }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Mark />
      <span className="leading-none">
        <span className={`block font-display text-lg font-bold tracking-wide ${light ? 'text-white' : 'text-ink'}`}>
          ROTAS
        </span>
        <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-gold">
          Excellence Awards
        </span>
      </span>
    </span>
  );
}
