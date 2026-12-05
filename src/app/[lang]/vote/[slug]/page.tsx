import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Squiggle, Star } from '@/components/brand';
import { ShareButtons } from '@/components/client';
import { NomineeAvatar } from '@/components/nominee-avatar';
import { getNominee, getSettings, windowState } from '@/lib/awards';
import { fmtNumber, percent } from '@/lib/format';
import { fill, getDict, isLang } from '@/lib/i18n';
import { siteUrl } from '@/lib/site';

import { BuyForm } from './buy-form';

export const dynamic = 'force-dynamic';

type Params = Promise<{ lang: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const n = await getNominee(slug, lang);
  if (!n) return {};
  const t = getDict(lang);
  return {
    title: `${n.name} · ${n.category_award}`,
    description: fill(t.ballot.shareText, { name: n.name }),
    openGraph: {
      title: `${n.name} · ${n.category_award}`,
      description: fill(t.ballot.shareText, { name: n.name }),
      ...(n.image_id ? { images: [`/api/images/${n.image_id}`] } : {}),
    },
  };
}

export default async function NomineePage({ params }: { params: Params }) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [n, settings] = await Promise.all([getNominee(slug, lang), getSettings()]);
  if (!n) notFound();

  const state = windowState(settings.voting_open_at, settings.voting_close_at);
  const shareUrl = `${(await siteUrl()).replace(/\/+$/, '')}/${lang}/vote/${n.slug}`;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
      <Link href={`/${lang}/vote#${n.category_slug}`} className="text-xs font-bold uppercase tracking-[0.14em] text-muted hover:text-ink">
        ← {t.ballot.back}
      </Link>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_25rem] lg:gap-14">
        {/* Profile */}
        <div className="order-2 lg:order-1">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
            <NomineeAvatar name={n.name} imageId={n.image_id} className="h-40 w-40 text-6xl shadow-[6px_6px_0_var(--color-brass)]" />
            <div className="min-w-0">
              <p className="eyebrow text-muted">{n.category_label}</p>
              <h1 className="display mt-2 text-5xl leading-[0.92] sm:text-6xl">{n.name}</h1>
              {n.organisation && <p className="mt-2 text-ink-soft">{n.organisation}</p>}
            </div>
          </div>
          <p className="mt-6 flex items-center gap-2 border-y border-ink py-3 text-sm font-bold uppercase tracking-[0.14em]">
            <Star className="h-3.5 w-3.5 text-brass" /> {n.category_award}
          </p>

          {settings.show_counts && (
            <dl className="grid grid-cols-3 border-b border-line py-5">
              <div>
                <dd className="display num text-4xl">{fmtNumber(n.vote_count, lang)}</dd>
                <dt className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted">{t.vote.votes}</dt>
              </div>
              <div>
                <dd className="display num text-4xl">
                  {n.rank}<span className="text-xl text-muted"> / {n.rivals}</span>
                </dd>
                <dt className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted">{t.ballot.rank}</dt>
              </div>
              <div>
                <dd className="display num text-4xl">{percent(n.vote_count, n.category_total)}%</dd>
                <dt className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted">{t.ballot.inCategory}</dt>
              </div>
            </dl>
          )}

          {n.bio && <p className="mt-6 max-w-prose whitespace-pre-line text-lg leading-relaxed text-ink-soft">{n.bio}</p>}

          <div className="mt-8">
            <ShareButtons
              url={shareUrl}
              text={fill(t.ballot.shareText, { name: n.name })}
              labels={{ share: t.ballot.share, copy: t.ballot.copy, copied: t.ballot.copied }}
            />
          </div>
        </div>

        {/* Vote ticket */}
        <div id="buy" className="order-1 lg:order-2">
          <div className="sheet perforated relative">
            <div className="flex items-center justify-between border-b border-ink px-6 py-3">
              <span className="eyebrow">{t.ballot.buyTitle}</span>
              <span className="num font-mono text-xs text-muted">{fmtNumber(settings.vote_price_xaf, lang)} FCFA / vote</span>
            </div>
            <div className="p-6">
              {state === 'open' ? (
                <BuyForm lang={lang} nomineeId={n.id} price={settings.vote_price_xaf} max={settings.max_votes_per_payment} t={t.ballot} />
              ) : (
                <p className="display py-6 text-center text-3xl">{state === 'closed' ? t.vote.closed : t.vote.notOpen}</p>
              )}
            </div>
          </div>
          {state === 'open' && (
            <p className="mt-5 flex items-center justify-end gap-2 text-clay">
              <Squiggle className="h-6 w-9 -scale-y-100" flip />
              <span className="hand text-2xl">{t.ballot.handNote}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
