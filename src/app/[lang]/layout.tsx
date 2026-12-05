import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import '../globals.css';
import { Wordmark } from '@/components/brand';
import { LangSwitch } from '@/components/client';
import { getDict, isLang, LANGS } from '@/lib/i18n';

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return {
    title: { default: `${t.brand} 2026`, template: `%s · ${t.brand}` },
    description: t.home.lead,
    metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3010'),
    alternates: { languages: { en: '/en', fr: '/fr' } },
    openGraph: { title: `${t.brand} 2026`, description: t.home.lead, type: 'website' },
  };
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  return (
    <html lang={lang}>
      <body className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href={`/${lang}`} aria-label={t.brand}>
              <Wordmark />
            </Link>
            <nav className="flex items-center gap-1 sm:gap-2">
              <Link href={`/${lang}#categories`} className="hidden rounded-full px-3 py-2 text-sm font-medium text-white/80 hover:text-white md:block">
                {t.nav.categories}
              </Link>
              <Link href={`/${lang}/nominate`} className="rounded-full px-3 py-2 text-sm font-medium text-white/80 hover:text-white">
                {t.nav.nominate}
              </Link>
              <Link href={`/${lang}/vote`} className="btn btn-gold !px-4 !py-2 text-sm">
                {t.nav.vote}
              </Link>
              <LangSwitch lang={lang} label={lang === 'en' ? 'FR' : 'EN'} />
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="bg-ink-deep text-white/70">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
            <div>
              <Wordmark />
              <p className="mt-4 max-w-xs text-sm leading-relaxed">{t.home.eyebrow}.</p>
            </div>
            <div className="text-sm">
              <p className="font-semibold text-white">{t.foundation}</p>
              <p className="mt-2 leading-relaxed">{t.footer.contact}</p>
            </div>
            <div className="text-sm md:text-right">
              <div className="flex gap-4 md:justify-end">
                <Link href={`/${lang}/nominate`} className="hover:text-white">{t.nav.nominate}</Link>
                <Link href={`/${lang}/vote`} className="hover:text-white">{t.nav.vote}</Link>
              </div>
              <p className="mt-4">© 2026 {t.foundation}. {t.footer.rights}</p>
              <p className="mt-1 text-white/40">{t.footer.builtBy}</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
