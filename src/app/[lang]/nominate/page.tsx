import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Squiggle } from '@/components/brand';
import { getCategories, getSettings, windowState } from '@/lib/awards';
import { fmtDate } from '@/lib/format';
import { getDict, isLang } from '@/lib/i18n';

import { NominateForm } from './nominate-form';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDict(lang).nominate.title } : {};
}

export default async function NominatePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [settings, categories] = await Promise.all([getSettings(), getCategories(lang)]);
  const state = windowState(settings.nominations_open_at, settings.nominations_close_at);

  const groups = (['education', 'social'] as const).map((g) => ({
    label: t.groups[g],
    items: categories
      .filter((c) => c.group_key === g)
      .map((c) => ({ id: c.id, label: c.label, award: c.award, group: g })),
  }));

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-14">
      <p className="eyebrow text-muted">{t.brand} · {t.edition}</p>
      <h1 className="display mt-2 text-6xl leading-[0.9] sm:text-8xl">{t.nominate.title}</h1>
      <div className="mt-5 grid gap-6 border-t border-ink pt-5 sm:grid-cols-[1fr_auto]">
        <p className="max-w-xl leading-relaxed text-ink-soft">{t.nominate.lead}</p>
        {settings.nominations_close_at && state === 'open' && (
          <div className="text-left sm:text-right">
            <p className="eyebrow text-clay">{t.status.nominationsOpen}</p>
            <p className="mt-1 font-bold">{fmtDate(settings.nominations_close_at, lang, true)}</p>
          </div>
        )}
      </div>

      <div className="mt-10 pb-8">
        {state === 'open' ? (
          <NominateForm lang={lang} t={t.nominate} groups={groups} />
        ) : (
          <div className="sheet p-8 text-center sm:p-12">
            <p className="display text-4xl">{t.nominate.closed}</p>
            {state === 'upcoming' && settings.nominations_open_at && (
              <p className="mt-3 text-muted">{fmtDate(settings.nominations_open_at, lang, true)}</p>
            )}
            <div className="mt-8 flex items-center justify-center gap-3">
              <Squiggle className="h-7 w-10 text-clay" />
              <Link href={`/${lang}/vote`} className="btn btn-ink">{t.nav.vote} →</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
