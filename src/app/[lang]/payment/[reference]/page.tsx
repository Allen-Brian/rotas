import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ShareButtons } from '@/components/client';
import { queryOne } from '@/lib/db';
import { fmtXaf, fmtNumber } from '@/lib/format';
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
  // Only offer a checkout link we trust: Tranzak's https page, or the local mock.
  const checkout =
    p.checkout_url && (p.checkout_url.startsWith('https://') || (p.mode === 'mock' && p.checkout_url.startsWith('/dev/')))
      ? p.checkout_url
      : null;

  const view =
    p.status === 'successful'
      ? { icon: '✓', tone: 'bg-emerald-50 text-emerald-600', title: t.payment.successTitle, body: fill(t.payment.successBody, { votes: fmtNumber(p.votes, lang), name: n?.name ?? '' }) }
      : pending
        ? { icon: '…', tone: 'bg-amber-50 text-amber-600', title: t.payment.pendingTitle, body: fill(t.payment.pendingBody, { amount: fmtXaf(p.amount, lang), phone: maskPhone(p.voter_phone) }) }
        : p.status === 'mismatch'
          ? { icon: '!', tone: 'bg-amber-50 text-amber-700', title: t.payment.reviewTitle, body: t.payment.reviewBody }
          : { icon: '×', tone: 'bg-red-50 text-red-600', title: t.payment.failedTitle, body: p.status === 'expired' ? t.payment.expiredBody : t.payment.failedBody };

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <div className="card p-8 text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl font-bold ${view.tone} ${pending ? 'animate-pulse' : ''}`}>
          {view.icon}
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold">{view.title}</h1>
        <p className="mt-2 text-muted">{view.body}</p>

        {pending && checkout && (
          <div className="mt-5 rounded-xl border border-gold/40 bg-gold/5 px-4 py-3 text-left text-sm">
            <p className="text-muted">{t.payment.noPrompt}</p>
            <a href={checkout} className="mt-2 inline-block font-semibold text-gold-deep hover:underline">
              {t.payment.continueCheckout} →
            </a>
          </div>
        )}

        <dl className="mt-8 grid grid-cols-2 gap-3 rounded-2xl bg-cream p-4 text-left text-sm">
          <dt className="text-muted">{t.payment.reference}</dt>
          <dd className="text-right font-mono font-bold">{p.reference}</dd>
          <dt className="text-muted">{t.payment.nominee}</dt>
          <dd className="text-right font-semibold">{n?.name}</dd>
          <dt className="text-muted">{t.payment.votes}</dt>
          <dd className="text-right">{fmtNumber(p.votes, lang)}</dd>
          <dt className="text-muted">{t.payment.amount}</dt>
          <dd className="text-right">{fmtXaf(p.amount, lang)}</dd>
          <dt className="text-muted">{t.payment.phone}</dt>
          <dd className="text-right">{maskPhone(p.voter_phone)}</dd>
        </dl>

        {pending && <StatusPoller reference={p.reference} />}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {n && !pending && (
            <Link href={`/${lang}/vote/${n.slug}`} className="btn btn-gold">
              {p.status === 'successful' ? t.payment.voteAgain : t.payment.tryAgain}
            </Link>
          )}
          <Link href={`/${lang}/vote`} className="btn btn-outline">{t.payment.backToVoting}</Link>
        </div>

        {p.status === 'successful' && n && (
          <div className="mt-8 flex justify-center border-t border-line pt-6">
            <ShareButtons
              url={shareUrl}
              text={fill(t.ballot.shareText, { name: n.name })}
              labels={{ share: t.ballot.share, copy: t.ballot.copy, copied: t.ballot.copied }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
