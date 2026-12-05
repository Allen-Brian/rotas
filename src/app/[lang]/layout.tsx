import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import '../globals.css';
import { Star, Wordmark } from '@/components/brand';
import { LangSwitch } from '@/components/client';
import { getDict, isLang, LANGS } from '@/lib/i18n';

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  const base = process.env.SITE_URL || process.env.URL || 'http://localhost:3010';
  return {
    title: { default: `${t.brand} 2026`, template: `%s · ${t.brand}` },
    description: t.home.lead,
    metadataBase: new URL(base),
    alternates: { languages: { en: '/en', fr: '/fr' } },
    openGraph: { title: `${t.brand} 2026`, description: t.home.lead, type: 'website' },
  };
}

export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  return (
    <html lang={lang}>
      <body className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-ink bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
            <Link href={`/${lang}`} aria-label={t.brand}>
              <Wordmark />
            </Link>
            <nav className="flex items-center gap-4 sm:gap-6">
              <Link href={`/${lang}#programme`} className="hidden text-xs font-bold uppercase tracking-[0.16em] hover:text-clay md:block">
                {t.nav.categories}
              </Link>
              <Link href={`/${lang}/nominate`} className="text-xs font-bold uppercase tracking-[0.16em] hover:text-clay">
                {t.nav.nominate}
              </Link>
              <Link href={`/${lang}/vote`} className="btn btn-ink !px-4 !py-2 !text-[0.72rem]">
                {t.nav.vote}
              </Link>
              <LangSwitch lang={lang} />
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-24 border-t-[3px] border-double border-ink">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <p className="display text-6xl">Rotas</p>
              <p className="mt-3 max-w-xs text-sm text-muted">{t.home.eyebrow}.</p>
            </div>
            <div className="text-sm">
              <p className="eyebrow">{t.foundation}</p>
              <p className="mt-3 leading-relaxed text-muted">{t.footer.contact}</p>
            </div>
            <div className="text-sm">
              <p className="eyebrow">{t.brand}</p>
              <ul className="mt-3 space-y-1.5">
                <li><Link href={`/${lang}/nominate`} className="hover:text-clay">{t.nav.nominate}</Link></li>
                <li><Link href={`/${lang}/vote`} className="hover:text-clay">{t.nav.vote}</Link></li>
                <li><Link href={`/${lang}#programme`} className="hover:text-clay">{t.nav.categories}</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted sm:px-6">
              <span className="flex items-center gap-2"><Star className="h-2.5 w-2.5 text-brass" /> © 2026 {t.foundation}. {t.footer.rights}</span>
              <span>{t.footer.builtBy}</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
