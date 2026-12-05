/** Eight-point star, the one ornament used across the site. */
export function Star({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12 0l2.3 7.2L21 3l-4.2 6.7L24 12l-7.2 2.3L21 21l-6.7-4.2L12 24l-2.3-7.2L3 21l4.2-6.7L0 12l7.2-2.3L3 3l6.7 4.2z" />
    </svg>
  );
}

/** Square monogram for favicons and the admin bar. */
export function Mark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <span className={`${className} inline-flex shrink-0 items-center justify-center bg-ink text-paper`} aria-hidden="true">
      <span className="display text-[1.15em] leading-none">R</span>
    </span>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-baseline gap-2">
      <span className="display text-[1.9rem] tracking-wide text-ink">Rotas</span>
      <span className="hidden flex-col text-[0.6rem] font-semibold uppercase leading-[1.25] tracking-[0.2em] text-muted sm:flex">
        <span>Excellence</span>
        <span>Awards · 2026</span>
      </span>
    </span>
  );
}

/** Hand-drawn arrow for the margin notes. */
export function Squiggle({ className = 'h-8 w-12', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 60 40" className={className} style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 6c10 2 22 6 28 14s8 12 18 14" />
      <path d="M42 28l8 6-9 3" />
    </svg>
  );
}
