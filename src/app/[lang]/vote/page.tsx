import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Countdown } from '@/components/client';
import { getBallot, getCategories, getSettings, windowState } from '@/lib/awards';
import { fill, getDict, isLang } from '@/lib/i18n';

import { VoteBoard } from './vote-board';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDict(lang).vote.title } : {};
}

export default async function VotePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  const [settings, categories, nominees] = await Promise.all([getSettings(), getCategories(lang), getBallot(lang)]);
  const state = windowState(settings.voting_open_at, settings.voting_close_at);
  // The admin can hide live counts (Settings); totals are then never sent to the browser.
  const showCounts = settings.show_counts;

  const blocks = categories.map((c) => {
    const list = nominees.filter((n) => n.category_id === c.id);
    return {
      id: c.id,
      slug: c.slug,
      group: c.group_key,
      label: c.label,
      award: c.award,
      isGrand: c.is_grand,
      total: showCounts ? list.reduce((s, n) => s + n.vote_count, 0) : 0,
      nominees: list.map((n) => ({
        id: n.id,
        slug: n.slug,
        name: n.name,
        organisation: n.organisation,
        image_id: n.image_id,
        vote_count: showCounts ? n.vote_count : 0,
      })),
    };
  });

  return (
    <>
      <section className="hero-bg text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-14 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">{t.brand} · {t.edition}</p>
            <h1 className="mt-3 font-display text-4xl font-bold">{t.vote.title}</h1>
            <p className="mt-3 max-w-xl text-white/70">
              {state === 'open'
                ? fill(t.vote.lead, { price: settings.vote_price_xaf })
                : state === 'closed'
                  ? t.vote.closed
                  : t.vote.notOpen}
            </p>
            {!showCounts && <p className="mt-2 text-sm text-gold-light">{t.vote.hidden}</p>}
          </div>
          {state === 'open' && settings.voting_close_at && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">{t.countdown.closesIn}</p>
              <Countdown target={new Date(settings.voting_close_at).toISOString()} labels={t.countdown} />
            </div>
          )}
          {state === 'upcoming' && settings.voting_open_at && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">{t.countdown.opensIn}</p>
              <Countdown target={new Date(settings.voting_open_at).toISOString()} labels={t.countdown} />
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <VoteBoard
          lang={lang}
          blocks={blocks}
          showCounts={showCounts}
          canVote={state === 'open'}
          labels={{
            search: t.vote.search,
            votes: t.vote.votes,
            vote: t.vote.vote,
            leading: t.vote.leading,
            noNominees: t.vote.noNominees,
            allCategories: t.vote.allCategories,
            groups: t.groups,
          }}
        />
      </div>
    </>
  );
}

