/** Nominee photo, or gold initials when none has been uploaded yet. */
export function NomineeAvatar({
  name,
  imageId,
  className = 'h-16 w-16 text-lg',
}: {
  name: string;
  imageId: string | null;
  className?: string;
}) {
  if (imageId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/images/${imageId}`}
        alt={name}
        loading="lazy"
        className={`${className} shrink-0 rounded-full object-cover ring-2 ring-gold/40`}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return (
    <div
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-ink font-display font-bold text-gold-light ring-2 ring-gold/40`}
    >
      {initials}
    </div>
  );
}
