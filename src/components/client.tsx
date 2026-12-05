'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Same page in the other language; remembers the choice for the proxy. */
export function LangSwitch({ lang, label }: { lang: 'en' | 'fr'; label: string }) {
  const pathname = usePathname() ?? `/${lang}`;
  const other = lang === 'en' ? 'fr' : 'en';
  const href = pathname.replace(/^\/(en|fr)(?=\/|$)/, `/${other}`);
  return (
    <Link
      href={href}
      onClick={() => {
        document.cookie = `lang=${other}; path=/; max-age=31536000; samesite=lax`;
      }}
      className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10"
      hrefLang={other}
    >
      {label}
    </Link>
  );
}

export function Countdown({
  target,
  labels,
}: {
  target: string;
  labels: { d: string; h: string; m: string; s: string };
}) {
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
    <div className="flex gap-2" suppressHydrationWarning>
      {parts.map((p) => (
        <div key={p.l} className="min-w-[3.6rem] rounded-xl border border-white/15 bg-white/5 px-2 py-2 text-center">
          <div className="font-display text-2xl font-bold tabular-nums text-white">
            {now === null ? '--' : String(p.v).padStart(2, '0')}
          </div>
          <div className="text-[0.65rem] uppercase tracking-wider text-white/60">{p.l}</div>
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
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-muted">{labels.share}</span>
      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-outline !px-4 !py-2 text-sm">
        WhatsApp
      </a>
      <a href={fb} target="_blank" rel="noopener noreferrer" className="btn btn-outline !px-4 !py-2 text-sm">
        Facebook
      </a>
      <button
        type="button"
        className="btn btn-outline !px-4 !py-2 text-sm"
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
