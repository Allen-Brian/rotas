import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ShareButtons } from '@/components/client';
import { queryOne } from '@/lib/db';
import { fmtNumber, fmtXaf } from '@/lib/format';
import { fill, getDict, isLang } from '@/lib/i18n';
import { settleIfDue } from '@/lib/payments';
import { maskPhone } from '@/lib/phone';
import { siteUrl } from '@/lib/site';

import { StatusPoller } from './status-poller';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

type Params = Promise<{ lang: string; reference: string }>;

export default async function PaymentPage({ params }: { params: Params }) {
  const { lang, reference } = await params;
  if (!isLang(lang) || !/^RV-[A-Z0-9]{8}$/.test(reference)) notFound();
  const t = getDict(lang);

  // Ask the gateway now rather than waiting for the webhook: the voter is
  // looking at this page and wants to see their votes counted.
  const p = await settleIfDue(reference, 2);
  if (!p) notFound();
  const n = await queryOne<{ name: string; slug: string }>('select name, slug from nominees where id = $1', [p.nominee_id]);

  const shareUrl = `${await siteUrl()}/${lang}/vote/${n?.slug ?? ''}`;
  const pending = p.status === 'initiated' || p.status === 'pending';
  const ok = p.status === 'successful';
  // Only hand out a checkout link we trust: Tranzak's https page, or the local mock.
  const checkout =
    p.checkout_url && (p.checkout_url.startsWith('https://') || (p.mode === 'mock' && p.checkout_url.startsWith('/dev/')))
      ? p.checkout_url
      : null;

  const title = ok
    ? t.payment.successTitle
    : pending
      ? t.payment.pendingTitle
      : p.status === 'mismatch'
        ? t.payment.reviewTitle
        : t.payment.failedTitle;
  const body = ok
    ? fill(t.payment.successBody, { votes: fmtNumber(p.votes, lang), name: n?.name ?? '' })
    : pending
      ? fill(t.payment.pendingBody, { amount: fmtXaf(p.amount, lang), phone: maskPhone(p.voter_phone) })
      : p.status === 'mismatch'
        ? t.payment.reviewBody
        : p.status === 'expired'
          ? t.payment.expiredBody
          : t.payment.failedBody;

  return (
    <div className="mx-auto max-w-xl px-4 pt-10 sm:px-6 sm:pt-14">
      {pending && (
        <div className="mb-8 flex justify-center" aria-hidden="true">
          <PhoneGlyph />
        </div>
      )}

      <div className="sheet torn relative">
        <div className="flex items-center justify-between border-b border-ink px-6 py-3">
          <span className="eyebrow">{t.payment.receipt}</span>
          <span className="num font-mono text-xs text-muted">{p.reference}</span>
        </div>

        <div className="px-6 pb-10 pt-7 sm:px-8">
          {ok && <span className="stamp absolute right-5 top-14 text-forest">{t.payment.stamp}</span>}
          <h1 className={`display text-4xl leading-none sm:text-5xl ${ok ? 'pr-28' : ''} ${!ok && !pending ? 'text-clay' : ''}`}>{title}</h1>
          <p className="mt-3 leading-relaxed text-ink-soft">{body}</p>

          {pending && checkout && (
            <div className="mt-5 border-l-4 border-brass bg-paper-deep/60 px-4 py-3 text-sm">
              <p className="text-ink-soft">{t.payment.noPrompt}</p>
              <a href={checkout} className="link-arrow mt-2 inline-block font-semibold">{t.payment.continueCheckout} →</a>
            </div>
          )}

          <dl className="mt-8 space-y-2.5 font-mono text-sm">
            <Row k={t.payment.nominee} v={n?.name ?? '—'} />
            <Row k={t.payment.votes} v={fmtNumber(p.votes, lang)} />
            <Row k={t.payment.phone} v={maskPhone(p.voter_phone)} />
            <Row k={t.payment.reference} v={p.reference} />
            <div className="!mt-4 flex items-baseline gap-3 border-t-2 border-dashed border-ink pt-3">
              <dt className="font-sans text-xs font-bold uppercase tracking-[0.14em]">{t.payment.amount}</dt>
              <span className="leader" />
              <dd className="display num text-3xl">{fmtXaf(p.amount, lang)}</dd>
            </div>
          </dl>

          {pending && <StatusPoller reference={p.reference} />}
        </div>
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
        {n && !pending && (
          <Link href={`/${lang}/vote/${n.slug}`} className="btn btn-ink">
            {ok ? t.payment.voteAgain : t.payment.tryAgain} →
          </Link>
        )}
        <Link href={`/${lang}/vote`} className="btn btn-line">{t.payment.backToVoting}</Link>
      </div>

      {ok && n && (
        <div className="mt-8 flex justify-center">
          <ShareButtons
            url={shareUrl}
            text={fill(t.ballot.shareText, { name: n.name })}
            labels={{ share: t.ballot.share, copy: t.ballot.copy, copied: t.ballot.copied }}
          />
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-muted">{k}</dt>
      <span className="leader" />
      <dd className="text-right font-semibold">{v}</dd>
    </div>
  );
}

/** A feature phone, buzzing while the USSD prompt is out. */
function PhoneGlyph() {
  return (
    <svg viewBox="0 0 64 96" className="buzz h-24 w-16" fill="none" stroke="var(--color-ink)" strokeWidth="2.5">
      <rect x="8" y="4" width="48" height="88" rx="6" fill="var(--color-card)" />
      <rect x="14" y="14" width="36" height="30" fill="var(--color-brass-light)" />
      <path d="M19 24h26M19 31h18M19 38h22" strokeWidth="2" />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={20 + c * 12} cy={56 + r * 10} r="2.5" fill="var(--color-ink)" stroke="none" />),
      )}
      <path d="M-2 30c-3 4-3 10 0 14M66 30c3 4 3 10 0 14" stroke="var(--color-clay)" />
    </svg>
  );
}
