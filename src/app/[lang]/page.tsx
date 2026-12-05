import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Squiggle, Star } from '@/components/brand';
import { Countdown } from '@/components/client';
import { getCategories, getSettings, getTotals, windowState } from '@/lib/awards';
import { fmtDate, fmtNumber } from '@/lib/format';
import { getDict, isLang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const ROMAN = ['I', 'II'];

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  const [settings, categories, totals] = await Promise.all([getSettings(), getCategories(lang), getTotals()]);
  const nom = windowState(settings.nominations_open_at, settings.nominations_close_at);
  const vote = windowState(settings.voting_open_at, settings.voting_close_at);
  const target = vote === 'open' ? settings.voting_close_at : vote === 'upcoming' ? settings.voting_open_at : null;

  const groups = (['education', 'social'] as const).map((g) => ({
    key: g,
    label: t.groups[g],
    items: categories.filter((c) => c.group_key === g),
  }));
  const nomLabel = nom === 'open' ? t.status.nominationsOpen : nom === 'upcoming' ? t.status.nominationsUpcoming : t.status.nominationsClosed;
  const voteLabel = vote === 'open' ? t.status.votingOpen : vote === 'upcoming' ? t.status.votingUpcoming : t.status.votingClosed;

  return (
    <>
      {/* ── Masthead ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink pb-3 text-[0.68rem] font-bold uppercase tracking-[0.2em]">
          <span>{t.foundation}</span>
          <span className="flex items-center gap-4">
            <Status on={nom === 'open'}>{nomLabel}</Status>
            <Status on={vote === 'open'}>{voteLabel}</Status>
          </span>
        </div>

        <div className="relative">
          <h1 className="display mt-6 text-[26vw] leading-[0.8] sm:text-[11.5rem] lg:text-[14rem]">
            Rotas
          </h1>
          <p className="hand absolute right-0 top-4 hidden -rotate-6 text-3xl text-clay md:block">{t.home.handNote}</p>
        </div>
        <div className="mt-3 grid gap-8 border-t border-ink pt-6 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="text-2xl font-light uppercase tracking-[0.18em] sm:text-3xl">{t.home.heroLine} · 2026</p>
            <p className="mt-5 max-w-2xl text-lg font-medium leading-snug sm:text-xl">{t.home.title}.</p>
            <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">{t.home.lead}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {vote === 'open' ? (
                <Link href={`/${lang}/vote`} className="btn btn-ink">{t.home.ctaVote} →</Link>
              ) : nom === 'open' ? (
                <Link href={`/${lang}/nominate`} className="btn btn-ink">{t.home.ctaNominate} →</Link>
              ) : (
                <Link href={`/${lang}/vote`} className="btn btn-ink">{t.nav.vote} →</Link>
              )}
              {vote === 'open' && nom === 'open' && (
                <Link href={`/${lang}/nominate`} className="btn btn-line">{t.home.ctaNominate}</Link>
              )}
              <Link href={`/${lang}#programme`} className="link-arrow">{t.home.ctaCategories}</Link>
            </div>
          </div>

          {/* Scoreboard */}
          <aside className="sheet w-full p-6 lg:w-[23rem]">
            {target ? (
              <>
                <p className="eyebrow text-muted">{vote === 'open' ? t.countdown.closesIn : t.countdown.opensIn}</p>
                <div className="mt-3"><Countdown target={new Date(target).toISOString()} labels={t.countdown} /></div>
              </>
            ) : (
              <p className="display text-4xl">{voteLabel}</p>
            )}
            <dl className="mt-6 grid grid-cols-3 border-t border-ink pt-4">
              <Fig label={t.home.stats.categories} value={fmtNumber(categories.length, lang)} />
              <Fig label={t.home.stats.nominees} value={fmtNumber(totals.nominees, lang)} />
              <Fig label={t.home.stats.votes} value={settings.show_counts ? fmtNumber(totals.votes, lang) : '—'} />
            </dl>
            {settings.ceremony_at && (
              <div className="mt-5 border-t border-dashed border-line pt-4">
                <p className="eyebrow text-brass">{t.home.ceremony}</p>
                <p className="mt-1 text-lg font-bold">{fmtDate(settings.ceremony_at, lang)}</p>
                {settings.ceremony_venue && <p className="text-sm text-muted">{settings.ceremony_venue}</p>}
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* ── Ticker of award names ───────────────────────────────── */}
      <div className="mt-14 overflow-hidden border-y border-ink bg-ink py-3 text-paper" aria-hidden="true">
        <div className="ticker">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0 items-center">
              {categories.map((c) => (
                <span key={`${k}-${c.id}`} className="flex items-center gap-6 pr-6 text-sm font-semibold uppercase tracking-[0.16em]">
                  {c.award}
                  <Star className="h-3 w-3 text-brass-light" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ── How it works ─────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
        <h2 className="display text-5xl sm:text-6xl">{t.home.howTitle}</h2>
        <ol className="mt-8 grid border-t border-ink sm:grid-cols-2 lg:grid-cols-4">
          {t.home.how.map((step, i) => (
            <li key={step.t} className="border-b border-line py-6 pr-6 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:pl-6 lg:first:pl-0 lg:last:border-r-0">
              <span className="display text-6xl text-brass">{i + 1}</span>
              <h3 className="mt-3 text-sm font-bold uppercase tracking-[0.14em]">{step.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── The programme (table of contents) ───────────────────── */}
      <section id="programme" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="display text-5xl sm:text-6xl">{t.home.categoriesTitle}</h2>
            <p className="mt-2 text-ink-soft">{t.home.categoriesLead}</p>
          </div>
          {nom === 'open' && (
            <Link href={`/${lang}/nominate`} className="group flex items-center gap-2 text-clay">
              <span className="hand text-2xl">{t.home.nominateNote}</span>
              <Squiggle className="h-7 w-10" />
            </Link>
          )}
        </div>

        <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-2">
          {groups.map((g, gi) => (
            <div key={g.key}>
              <h3 className="flex items-baseline gap-3 border-b-[3px] border-double border-ink pb-2">
                <span className="display text-3xl text-brass">{ROMAN[gi]}.</span>
                <span className="display text-3xl">{g.label}</span>
                <span className="ml-auto text-xs font-bold text-muted">{g.items.length}</span>
              </h3>
              <ol>
                {g.items.map((c) => (
                  <li key={c.id}>
                    <Link href={`/${lang}/vote#${c.slug}`} className="group flex items-baseline gap-3 border-b border-line py-3">
                      <span className="num w-7 shrink-0 text-xs font-bold text-muted">{String(categories.indexOf(c) + 1).padStart(2, '0')}</span>
                      <span className="min-w-0">
                        <span className={`block font-semibold group-hover:text-clay ${c.is_grand ? 'text-lg' : ''}`}>
                          {c.is_grand && <Star className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px text-brass" />}
                          {c.award}
                        </span>
                        <span className="block text-xs text-muted">{c.label}</span>
                      </span>
                      <span className="leader" />
                      <span className="text-xs font-bold uppercase tracking-widest opacity-0 transition group-hover:opacity-100">→</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Status({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className={`flex items-center gap-1.5 ${on ? 'text-forest' : 'text-muted'}`}>
      <span className={`h-2 w-2 rounded-full ${on ? 'animate-pulse bg-forest' : 'bg-line'}`} />
      {children}
    </span>
  );
}

function Fig({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="display num text-3xl">{value}</dd>
      <dt className="mt-1 text-[0.62rem] font-bold uppercase leading-tight tracking-[0.12em] text-muted">{label}</dt>
    </div>
  );
}
