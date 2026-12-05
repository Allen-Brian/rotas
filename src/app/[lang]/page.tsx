import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Countdown } from '@/components/client';
import { getCategories, getSettings, getTotals, windowState } from '@/lib/awards';
import { fmtDate, fmtNumber } from '@/lib/format';
import { getDict, isLang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  const [settings, categories, totals] = await Promise.all([getSettings(), getCategories(lang), getTotals()]);
  const nom = windowState(settings.nominations_open_at, settings.nominations_close_at);
  const vote = windowState(settings.voting_open_at, settings.voting_close_at);

  const countdownTarget =
    vote === 'open' ? settings.voting_close_at : vote === 'upcoming' ? settings.voting_open_at : null;

  const groups = (['education', 'social'] as const).map((g) => ({
    key: g,
    label: t.groups[g],
    items: categories.filter((c) => c.group_key === g),
  }));

  return (
    <>
      {/* Hero */}
      <section className="hero-bg relative overflow-hidden text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <div className="flex flex-wrap gap-2">
              <StatusPill on={nom === 'open'}>
                {nom === 'open' ? t.status.nominationsOpen : nom === 'upcoming' ? t.status.nominationsUpcoming : t.status.nominationsClosed}
              </StatusPill>
              <StatusPill on={vote === 'open'}>
                {vote === 'open' ? t.status.votingOpen : vote === 'upcoming' ? t.status.votingUpcoming : t.status.votingClosed}
              </StatusPill>
            </div>
            <p className="mt-8 text-sm font-semibold uppercase tracking-[0.2em] text-gold">{t.home.eyebrow}</p>
            <h1 className="mt-4 font-display text-4xl font-bold leading-[1.1] sm:text-5xl lg:text-6xl">
              <span className="gold-text">{t.brand}</span>
              <span className="mt-3 block text-2xl font-semibold text-white/90 sm:text-3xl">{t.home.title}</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">{t.home.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {vote === 'open' && (
                <Link href={`/${lang}/vote`} className="btn btn-gold">{t.home.ctaVote}</Link>
              )}
              {nom === 'open' && (
                <Link href={`/${lang}/nominate`} className={vote === 'open' ? 'btn btn-ghost' : 'btn btn-gold'}>
                  {t.home.ctaNominate}
                </Link>
              )}
              {vote !== 'open' && (
                <Link href={`/${lang}/vote`} className="btn btn-ghost">{t.nav.vote}</Link>
              )}
              <Link href={`/${lang}#categories`} className="btn btn-ghost">{t.home.ctaCategories}</Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur sm:p-8">
            {countdownTarget && (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
                  {vote === 'open' ? t.countdown.closesIn : t.countdown.opensIn}
                </p>
                <div className="mt-3">
                  <Countdown target={new Date(countdownTarget).toISOString()} labels={t.countdown} />
                </div>
              </>
            )}
            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-6 text-center">
              <Stat value={fmtNumber(categories.length, lang)} label={t.home.stats.categories} />
              <Stat value={fmtNumber(totals.nominees, lang)} label={t.home.stats.nominees} />
              <Stat value={settings.show_counts ? fmtNumber(totals.votes, lang) : '•••'} label={t.home.stats.votes} />
            </div>
            {settings.ceremony_at && (
              <div className="mt-6 rounded-2xl bg-gold/10 p-4 ring-1 ring-gold/30">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">{t.home.ceremony}</p>
                <p className="mt-1 font-display text-lg font-semibold">{fmtDate(settings.ceremony_at, lang)}</p>
                {settings.ceremony_venue && <p className="text-sm text-white/70">{settings.ceremony_venue}</p>}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-bold">{t.home.howTitle}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.home.how.map((step, i) => (
            <div key={step.t} className="card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-ink font-display font-bold text-gold-light">
                {i + 1}
              </div>
              <h3 className="mt-4 font-semibold">{step.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="scroll-mt-20 border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-3xl font-bold">{t.home.categoriesTitle}</h2>
          <div className="mt-8 grid gap-10 lg:grid-cols-2">
            {groups.map((g) => (
              <div key={g.key}>
                <h3 className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.18em] text-gold-deep">
                  {g.label}
                  <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-muted">{g.items.length}</span>
                </h3>
                <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
                  {g.items.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/${lang}/vote#${c.slug}`}
                        className={`flex items-start justify-between gap-4 px-4 py-3 hover:bg-cream ${c.is_grand ? 'bg-gold/5' : ''}`}
                      >
                        <span>
                          <span className="block text-sm font-semibold">{c.award}</span>
                          <span className="block text-xs text-muted">{c.label}</span>
                        </span>
                        {c.is_grand && <span className="badge bg-gold text-ink">★</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function StatusPill({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
        on ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30' : 'bg-white/5 text-white/60 ring-1 ring-white/15'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'animate-pulse bg-emerald-300' : 'bg-white/40'}`} />
      {children}
    </span>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="font-display text-2xl font-bold text-gold-light">{value}</div>
      <div className="mt-1 text-[0.7rem] leading-tight text-white/60">{label}</div>
    </div>
  );
}
