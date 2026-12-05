'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Same page in the other language; remembers the choice for the proxy. */
export function LangSwitch({ lang }: { lang: 'en' | 'fr' }) {
  const pathname = usePathname() ?? `/${lang}`;
  const other = lang === 'en' ? 'fr' : 'en';
  const href = pathname.replace(/^\/(en|fr)(?=\/|$)/, `/${other}`);
  return (
    <span className="flex items-center text-xs font-bold tracking-widest">
      <span className="px-1.5 text-ink" aria-current="true">{lang.toUpperCase()}</span>
      <span className="text-line">/</span>
      <Link
        href={href}
        hrefLang={other}
        onClick={() => {
          document.cookie = `lang=${other}; path=/; max-age=31536000; samesite=lax`;
        }}
        className="px-1.5 text-muted hover:text-ink"
      >
        {other.toUpperCase()}
      </Link>
    </span>
  );
}

/** Big Anton numerals, like a scoreboard. */
export function Countdown({ target, labels }: { target: string; labels: { d: string; h: string; m: string; s: string } }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, new Date(target).getTime() - (now ?? new Date(target).getTime()));
  const parts = [
    { v: Math.floor(diff / 86_400_000), l: labels.d },
    { v: Math.floor((diff / 3_600_000) % 24), l: labels.h },
    { v: Math.floor((diff / 60_000) % 60), l: labels.m },
    { v: Math.floor((diff / 1000) % 60), l: labels.s },
  ];
  return (
    <div className="flex items-end gap-3" suppressHydrationWarning>
      {parts.map((p, i) => (
        <div key={p.l} className="flex items-end gap-3">
          <div>
            <div className="display num text-5xl sm:text-6xl">{now === null ? '--' : String(p.v).padStart(2, '0')}</div>
            <div className="mt-1 text-[0.62rem] font-bold uppercase tracking-[0.2em] text-muted">{p.l}</div>
          </div>
          {i < parts.length - 1 && <span className="display pb-6 text-3xl text-line">:</span>}
        </div>
      ))}
    </div>
  );
}

export function ShareButtons({ url, text, labels }: { url: string; text: string; labels: { share: string; copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  const wa = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className="eyebrow text-muted">{labels.share}</span>
      <a href={wa} target="_blank" rel="noopener noreferrer" className="link-arrow">WhatsApp ↗</a>
      <a href={fb} target="_blank" rel="noopener noreferrer" className="link-arrow">Facebook ↗</a>
      <button
        type="button"
        className="link-arrow"
        onClick={async () => {
          await navigator.clipboard.writeText(url).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  );
}
