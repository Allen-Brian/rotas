import type { Lang } from './i18n';

const TZ = 'Africa/Douala';

export function fmtNumber(n: number, lang: Lang = 'en'): string {
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB').format(n);
}

export function fmtXaf(n: number, lang: Lang = 'en'): string {
  return `${fmtNumber(n, lang)} FCFA`;
}

export function fmtDate(d: Date | string | null, lang: Lang = 'en', withTime = false): string {
  if (!d) return '-';
  return new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    timeZone: TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(d));
}

export function fmtDateTimeShort(d: Date | string | null): string {
  if (!d) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(d));
}

/** Value for <input type="datetime-local"> in Douala time (UTC+1, no DST). */
export function toDoualaInput(d: Date | null): string {
  if (!d) return '';
  const shifted = new Date(new Date(d).getTime() + 3600_000);
  return shifted.toISOString().slice(0, 16);
}

/** Parse a datetime-local value entered in Douala time. */
export function fromDoualaInput(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  return new Date(`${v}:00+01:00`);
}

export function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}
