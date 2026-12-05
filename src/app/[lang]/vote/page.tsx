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

  const blocks = categories.map((c, i) => {
    const list = nominees.filter((n) => n.category_id === c.id);
    return {
      id: c.id,
      no: i + 1,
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

  const target = state === 'open' ? settings.voting_close_at : state === 'upcoming' ? settings.voting_open_at : null;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
      <div className="grid gap-8 border-b border-ink pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="eyebrow text-muted">{t.brand} · {t.edition}</p>
          <h1 className="display mt-2 text-6xl leading-[0.9] sm:text-8xl">{t.vote.title}</h1>
          <p className="mt-5 max-w-xl leading-relaxed text-ink-soft">
            {state === 'open'
              ? fill(t.vote.lead, { price: settings.vote_price_xaf })
              : state === 'closed'
                ? t.vote.closed
                : t.vote.notOpen}
          </p>
          {!showCounts && <p className="hand mt-2 text-2xl text-clay">{t.vote.hidden}</p>}
        </div>
        {target && (
          <div className="sheet-soft p-5">
            <p className="eyebrow mb-2 text-muted">{state === 'open' ? t.countdown.closesIn : t.countdown.opensIn}</p>
            <Countdown target={new Date(target).toISOString()} labels={t.countdown} />
          </div>
        )}
      </div>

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
  );
}
