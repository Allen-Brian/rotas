/**
 * Nominee portrait. Without a photo: initials set in Anton on a tinted
 * square, the tint picked from the name so a row of nominees doesn't look
 * like a row of identical placeholders.
 */
const TINTS = ['#e2bc62', '#c9d6c3', '#e8c4b0', '#cfd3e0', '#e6d3a8', '#d9c2d0'];

export function NomineeAvatar({
  name,
  imageId,
  className = 'h-16 w-16 text-2xl',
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
        className={`${className} shrink-0 border border-ink object-cover grayscale-[15%]`}
      />
    );
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <div
      aria-hidden="true"
      style={{ background: TINTS[h % TINTS.length] }}
      className={`${className} display flex shrink-0 items-center justify-center border border-ink text-ink`}
    >
      {initials}
    </div>
  );
}
