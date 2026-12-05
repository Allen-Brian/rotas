import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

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
  const shareUrl = `${await siteUrl()}/${lang}/vote/${n.slug}`;

  return (
    <>
      <section className="hero-bg text-white">
        <div className="mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6">
          <Link href={`/${lang}/vote#${n.category_slug}`} className="text-sm text-white/60 hover:text-white">
            ← {t.ballot.back}
          </Link>
          <div className="mt-8 flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
            <NomineeAvatar name={n.name} imageId={n.image_id} className="h-32 w-32 text-4xl" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">{n.category_label}</p>
              <h1 className="mt-2 font-display text-4xl font-bold">{n.name}</h1>
              {n.organisation && <p className="mt-1 text-white/70">{n.organisation}</p>}
              <p className="mt-2 text-sm text-gold-light">{n.category_award}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-16 grid max-w-5xl gap-6 px-4 pb-20 sm:px-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="order-2 space-y-6 lg:order-1">
          {settings.show_counts && (
            <div className="card grid grid-cols-3 divide-x divide-line p-5 text-center">
              <div>
                <p className="font-display text-3xl font-bold">{fmtNumber(n.vote_count, lang)}</p>
                <p className="text-xs text-muted">{t.vote.votes}</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold">
                  #{n.rank}
                  <span className="text-base font-normal text-muted"> / {n.rivals}</span>
                </p>
                <p className="text-xs text-muted">{t.ballot.rank}</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold">{percent(n.vote_count, n.category_total)}%</p>
                <p className="text-xs text-muted">{t.ballot.inCategory}</p>
              </div>
            </div>
          )}
          {n.bio && (
            <div className="card p-6">
              <p className="whitespace-pre-line leading-relaxed text-ink/80">{n.bio}</p>
            </div>
          )}
          <div className="card p-5">
            <ShareButtons
              url={shareUrl}
              text={fill(t.ballot.shareText, { name: n.name })}
              labels={{ share: t.ballot.share, copy: t.ballot.copy, copied: t.ballot.copied }}
            />
          </div>
        </div>

        <div id="buy" className="card order-1 p-6 sm:p-8 lg:order-2">
          <h2 className="font-display text-2xl font-bold">{t.ballot.buyTitle}</h2>
          <p className="mt-1 text-sm text-muted">{fill(t.vote.lead, { price: settings.vote_price_xaf })}</p>
          <div className="mt-6">
            {state === 'open' ? (
              <BuyForm
                lang={lang}
                nomineeId={n.id}
                price={settings.vote_price_xaf}
                max={settings.max_votes_per_payment}
                t={t.ballot}
              />
            ) : (
              <p className="rounded-xl bg-cream p-4 text-center font-semibold">
                {state === 'closed' ? t.vote.closed : t.vote.notOpen}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

