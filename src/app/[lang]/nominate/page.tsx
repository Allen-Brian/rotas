import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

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
    <>
      <section className="hero-bg text-white">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">{t.brand} · {t.edition}</p>
          <h1 className="mt-3 font-display text-4xl font-bold">{t.nominate.title}</h1>
          <p className="mt-4 text-white/70">{t.nominate.lead}</p>
          {settings.nominations_close_at && state === 'open' && (
            <p className="mt-4 text-sm text-gold-light">
              {t.status.nominationsOpen} · {fmtDate(settings.nominations_close_at, lang, true)}
            </p>
          )}
        </div>
      </section>
      <div className="mx-auto -mt-6 max-w-3xl px-4 pb-20 sm:px-6">
        {state === 'open' ? (
          <NominateForm lang={lang} t={t.nominate} groups={groups} />
        ) : (
          <div className="card p-8 text-center">
            <p className="font-semibold">{t.nominate.closed}</p>
            {state === 'upcoming' && settings.nominations_open_at && (
              <p className="mt-2 text-muted">{fmtDate(settings.nominations_open_at, lang, true)}</p>
            )}
            <a href={`/${lang}/vote`} className="btn btn-ink mt-6">{t.nav.vote}</a>
          </div>
        )}
      </div>
    </>
  );
}

