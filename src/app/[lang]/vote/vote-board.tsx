'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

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
  slug: string;
  group: 'education' | 'social';
  label: string;
  award: string;
  isGrand: boolean;
  total: number;
  nominees: Nominee[];
}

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
      <div className="sticky top-[60px] z-30 -mx-4 border-b border-line bg-cream/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={labels.search}
            aria-label={labels.search}
            className="field sm:max-w-xs"
          />
          <div className="flex gap-2 overflow-x-auto" role="tablist">
            {(['all', 'education', 'social'] as const).map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={group === g}
                onClick={() => setGroup(g)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                  group === g ? 'bg-ink text-white' : 'bg-white text-ink ring-1 ring-line hover:ring-gold'
                }`}
              >
                {g === 'all' ? labels.allCategories : labels.groups[g]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-10">
        {visible.map((b) => (
          <section key={b.id} id={b.slug} className="scroll-mt-40">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-deep">{b.label}</p>
                <h2 className="font-display text-2xl font-bold">
                  {b.isGrand && <span className="mr-2 text-gold">★</span>}
                  {b.award}
                </h2>
              </div>
              {showCounts && b.total > 0 && (
                <p className="text-sm text-muted">
                  {nf.format(b.total)} {labels.votes}
                </p>
              )}
            </div>

            {b.shown.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-line bg-white px-4 py-6 text-center text-sm text-muted">
                {labels.noNominees}
              </p>
            ) : (
              <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {b.shown.map((n) => {
                  const rank = b.nominees.indexOf(n) + 1;
                  const pct = b.total > 0 ? Math.round((n.vote_count / b.total) * 1000) / 10 : 0;
                  const leading = showCounts && rank === 1 && n.vote_count > 0;
                  return (
                    <li key={n.id} className={`card flex flex-col p-4 ${leading ? 'ring-2 ring-gold/60' : ''}`}>
                      <Link href={`/${lang}/vote/${n.slug}`} className="flex items-center gap-3">
                        <NomineeAvatar name={n.name} imageId={n.image_id} className="h-14 w-14 text-base" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-semibold">{n.name}</p>
                            {leading && <span className="badge bg-gold/15 text-gold-deep">{labels.leading}</span>}
                          </div>
                          {n.organisation && <p className="truncate text-xs text-muted">{n.organisation}</p>}
                        </div>
                        {showCounts && <span className="font-display text-lg font-bold text-ink/30">#{rank}</span>}
                      </Link>
                      {showCounts && (
                        <div className="mt-4">
                          <div className="mb-1.5 flex justify-between text-xs">
                            <span className="font-semibold">
                              {nf.format(n.vote_count)} {labels.votes}
                            </span>
                            <span className="text-muted">{pct}%</span>
                          </div>
                          <div className="bar"><span style={{ width: `${pct}%` }} /></div>
                        </div>
                      )}
                      <Link
                        href={`/${lang}/vote/${n.slug}`}
                        className={`btn mt-4 !py-2 text-sm ${canVote ? 'btn-gold' : 'btn-outline'}`}
                      >
                        {labels.vote}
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

