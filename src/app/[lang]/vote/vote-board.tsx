'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Star } from '@/components/brand';
import { NomineeAvatar } from '@/components/nominee-avatar';

interface Nominee {
  id: string;
  slug: string;
  name: string;
  organisation: string | null;
  image_id: string | null;
  vote_count: number;
}
interface CategoryBlock {
  id: number;
  no: number;
  slug: string;
  group: 'education' | 'social';
  label: string;
  award: string;
  isGrand: boolean;
  total: number;
  nominees: Nominee[];
}

/**
 * The ballot as a results sheet: one numbered section per award, nominees
 * listed as rows with a race bar, like a printed standings table.
 */
export function VoteBoard({
  lang,
  blocks,
  showCounts,
  canVote,
  labels,
}: {
  lang: 'en' | 'fr';
  blocks: CategoryBlock[];
  showCounts: boolean;
  canVote: boolean;
  labels: {
    search: string;
    votes: string;
    vote: string;
    leading: string;
    noNominees: string;
    allCategories: string;
    groups: { education: string; social: string };
  };
}) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<'all' | 'education' | 'social'>('all');
  const nf = useMemo(() => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB'), [lang]);

  const needle = q.trim().toLowerCase();
  const visible = blocks
    .filter((b) => group === 'all' || b.group === group)
    .map((b) => ({
      ...b,
      shown: needle
        ? b.nominees.filter((n) => `${n.name} ${n.organisation ?? ''}`.toLowerCase().includes(needle))
        : b.nominees,
    }))
    .filter((b) => !needle || b.shown.length > 0 || b.label.toLowerCase().includes(needle) || b.award.toLowerCase().includes(needle));

  return (
    <div>
      <div className="sticky top-[57px] z-30 -mx-4 border-b border-ink bg-paper/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:px-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 overflow-x-auto" role="tablist">
            {(['all', 'education', 'social'] as const).map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={group === g}
                onClick={() => setGroup(g)}
                className={`whitespace-nowrap px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] transition ${
                  group === g ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {g === 'all' ? labels.allCategories : labels.groups[g]}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={labels.search}
            aria-label={labels.search}
            className="field !py-2 sm:max-w-xs"
          />
        </div>
      </div>

      <div className="mt-6 space-y-14">
        {visible.map((b) => (
          <section key={b.id} id={b.slug} className="scroll-mt-36">
            <header className="flex flex-wrap items-end gap-x-4 gap-y-1 border-b-[3px] border-double border-ink pb-2">
              <span className="display num text-4xl text-brass">{String(b.no).padStart(2, '0')}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-muted">{b.label}</p>
                <h2 className="display text-3xl leading-none sm:text-4xl">
                  {b.isGrand && <Star className="mr-2 inline h-5 w-5 -translate-y-1 text-brass" />}
                  {b.award}
                </h2>
              </div>
              {showCounts && b.total > 0 && (
                <p className="num text-sm font-semibold text-ink-soft">
                  {nf.format(b.total)} {labels.votes}
                </p>
              )}
            </header>

            {b.shown.length === 0 ? (
              <p className="hand py-6 text-2xl text-muted">{labels.noNominees}</p>
            ) : (
              <ol>
                {b.shown.map((n) => {
                  const rank = b.nominees.indexOf(n) + 1;
                  const pct = b.total > 0 ? Math.round((n.vote_count / b.total) * 1000) / 10 : 0;
                  const leading = showCounts && rank === 1 && n.vote_count > 0;
                  return (
                    <li key={n.id} className="border-b border-line">
                      <Link
                        href={`/${lang}/vote/${n.slug}`}
                        className="group grid grid-cols-[2rem_auto_1fr_auto] items-center gap-x-3 py-3 sm:grid-cols-[2.5rem_auto_1fr_14rem_auto] sm:gap-x-5"
                      >
                        <span className={`display num text-2xl ${leading ? 'text-brass' : 'text-line'}`}>
                          {showCounts ? rank : '·'}
                        </span>
                        <NomineeAvatar name={n.name} imageId={n.image_id} className="h-12 w-12 text-lg" />
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="truncate font-semibold group-hover:text-clay">{n.name}</span>
                            {leading && <span className="hand shrink-0 text-xl leading-none text-clay">{labels.leading}</span>}
                          </span>
                          {n.organisation && <span className="block truncate text-xs text-muted">{n.organisation}</span>}
                          {showCounts && (
                            <span className="mt-1.5 block sm:hidden">
                              <span className={`race block ${leading ? 'lead' : ''}`}><span style={{ width: `${pct}%` }} /></span>
                            </span>
                          )}
                        </span>
                        {showCounts ? (
                          <span className="hidden sm:block">
                            <span className="mb-1 flex justify-between text-xs">
                              <span className="num font-bold">{nf.format(n.vote_count)}</span>
                              <span className="num text-muted">{pct}%</span>
                            </span>
                            <span className={`race block ${leading ? 'lead' : ''}`}><span style={{ width: `${pct}%` }} /></span>
                          </span>
                        ) : (
                          <span className="hidden sm:block" />
                        )}
                        <span
                          className={`whitespace-nowrap border-b-2 pb-0.5 text-xs font-bold uppercase tracking-[0.14em] transition ${
                            canVote ? 'border-ink group-hover:border-clay group-hover:text-clay' : 'border-transparent text-muted'
                          }`}
                        >
                          {canVote ? `${labels.vote} →` : '→'}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
