import 'server-only';

import { query, queryOne, tx } from './db';
import { makeReference, rateLimit } from './security';
import { siteUrl } from './site';
import { classifyStatus, fetchDetails, gatewayConfig, openCharge } from './tranzak';

export interface PaymentRow {
  id: string;
  reference: string;
  nominee_id: string;
  votes: number;
  unit_price: number;
  amount: number;
  currency: string;
  voter_name: string | null;
  voter_phone: string;
  lang: 'en' | 'fr';
  mode: string;
  status: 'initiated' | 'pending' | 'successful' | 'failed' | 'cancelled' | 'expired' | 'mismatch';
  channel: 'push' | 'web' | null;
  provider_ref: string | null;
  provider_status: string | null;
  provider_method: string | null;
  provider_txn_id: string | null;
  checkout_url: string | null;
  failure_reason: string | null;
  last_checked_at: Date | null;
  settled_at: Date | null;
  created_at: Date;
}

const FINAL = new Set(['successful', 'failed', 'cancelled', 'expired', 'mismatch']);
export const isFinal = (status: string) => FINAL.has(status);

/** Payments left unconfirmed this long are closed as expired by the reconciler. */
const EXPIRE_AFTER_HOURS = 24;

export interface StartVoteInput {
  nomineeId: string;
  nomineeName: string;
  votes: number;
  unitPrice: number;
  voterName: string | null;
  voterPhone: string;
  lang: 'en' | 'fr';
  ipHash: string;
  /** Random per rendered form; makes a double-submit return the same payment. */
  clientToken: string | null;
}

export type StartResult = { ok: true; reference: string } | { ok: false; reason: 'db' | 'gateway' | 'not-configured' };

/**
 * Create the payment row, then ask Tranzak to charge the voter's phone.
 *
 * The amount is computed here from the vote count and the price in
 * settings - the browser only says *how many* votes. The row is written
 * before the gateway call so a failed call still leaves evidence, and its
 * reference is the gateway's `mchTransactionRef`, which Tranzak keeps
 * unique for 30 days (no double charge on a retry).
 */
export async function startVotePayment(input: StartVoteInput): Promise<StartResult> {
  let mode: string;
  try {
    mode = gatewayConfig().mode;
  } catch {
    return { ok: false, reason: 'not-configured' };
  }

  if (input.clientToken) {
    const dup = await queryOne<{ reference: string }>('select reference from payments where client_token = $1', [input.clientToken]);
    if (dup) return { ok: true, reference: dup.reference };
  }

  const amount = input.votes * input.unitPrice;
  const row = await queryOne<{ id: string; reference: string }>(
    `insert into payments (reference, nominee_id, votes, unit_price, amount, currency, voter_name, voter_phone,
                           lang, mode, status, ip_hash, client_token)
     values ($1, $2, $3, $4, $5, 'XAF', $6, $7, $8, $9, 'initiated', $10, $11)
     on conflict (client_token) where client_token is not null do nothing
     returning id, reference`,
    [makeReference('RV'), input.nomineeId, input.votes, input.unitPrice, amount, input.voterName,
     input.voterPhone, input.lang, mode, input.ipHash, input.clientToken],
  );
  if (!row) {
    // Lost a race with an identical submit: return that one.
    const dup = input.clientToken
      ? await queryOne<{ reference: string }>('select reference from payments where client_token = $1', [input.clientToken])
      : null;
    return dup ? { ok: true, reference: dup.reference } : { ok: false, reason: 'db' };
  }

  const base = await siteUrl();
  try {
    const charge = await openCharge({
      amount,
      currency: 'XAF',
      description: `ROTAS Excellence Awards: ${input.votes} vote(s) for ${input.nomineeName}`,
      mchTransactionRef: row.reference,
      returnUrl: `${base}/${input.lang}/payment/${row.reference}`,
      callbackUrl: `${base}/api/tranzak/webhook`,
      phone: input.voterPhone,
    });
    const outcome = classifyStatus(charge.status);
    await query(
      `update payments set status = $2, provider_ref = $3, provider_status = $4, checkout_url = $5, channel = $6,
              failure_reason = $7, updated_at = now()
        where id = $1`,
      [
        row.id,
        outcome === 'pending' ? 'pending' : outcome === 'successful' ? 'pending' : outcome, // success is only ever recorded by settlePayment
        charge.requestId,
        charge.status,
        charge.checkoutUrl,
        charge.channel,
        outcome === 'failed' || outcome === 'cancelled' ? `Gateway reported ${charge.status}` : null,
      ],
    );
    return { ok: true, reference: row.reference };
  } catch (err) {
    await query(`update payments set status = 'failed', failure_reason = $2, updated_at = now() where id = $1`, [
      row.id,
      String(err).slice(0, 500),
    ]);
    console.error(JSON.stringify({ level: 'error', at: 'startVotePayment', ref: row.reference, error: String(err) }));
    return { ok: false, reason: 'gateway' };
  }
}

/**
 * Bring one payment up to date with Tranzak and, if it succeeded, count
 * its votes. The single place votes are ever added.
 *
 * Safe to call any number of times from any path at the same moment
 * (payment page, poller, notification, reconciler): the status guard on
 * the UPDATE lets exactly one caller add the votes.
 */
export async function settlePayment(paymentId: string, opts: { refresh?: boolean } = {}): Promise<PaymentRow | null> {
  const p = await queryOne<PaymentRow>('select * from payments where id = $1', [paymentId]);
  if (!p || isFinal(p.status) || !p.provider_ref) return p;

  let d;
  try {
    d = await fetchDetails(p.provider_ref, opts.refresh);
  } catch (err) {
    await query('update payments set check_count = check_count + 1, last_checked_at = now() where id = $1', [p.id]);
    console.error(JSON.stringify({ level: 'error', at: 'settlePayment', ref: p.reference, error: String(err) }));
    return p;
  }

  const outcome = classifyStatus(d.status);

  if (outcome === 'pending') {
    const expired = Date.now() - new Date(p.created_at).getTime() > EXPIRE_AFTER_HOURS * 3600_000;
    return queryOne<PaymentRow>(
      `update payments set provider_status = $2, checkout_url = coalesce($4, checkout_url),
              check_count = check_count + 1, last_checked_at = now(), updated_at = now(),
              status = case when $3 then 'expired' else status end,
              failure_reason = case when $3 then 'No confirmation from Tranzak within ${EXPIRE_AFTER_HOURS}h' else failure_reason end
        where id = $1 and status in ('initiated', 'pending') returning *`,
      [p.id, d.status, expired, d.checkoutUrl],
    ).then((r) => r ?? queryOne<PaymentRow>('select * from payments where id = $1', [p.id]));
  }

  if (outcome === 'failed' || outcome === 'cancelled') {
    return queryOne<PaymentRow>(
      `update payments set status = $2, provider_status = $3, failure_reason = coalesce(failure_reason, $4),
              check_count = check_count + 1, last_checked_at = now(), updated_at = now()
        where id = $1 and status in ('initiated', 'pending') returning *`,
      [p.id, outcome, d.status, `Tranzak reported ${d.status}`],
    ).then((r) => r ?? queryOne<PaymentRow>('select * from payments where id = $1', [p.id]));
  }

  // SUCCESSFUL: count only if Tranzak's record is ours and matches what we asked for.
  const refOk = d.requestId === p.provider_ref && (d.mchTransactionRef === p.reference || d.mchTransactionRef === `${p.reference}-W`);
  const mismatch = !refOk
    ? `reference mismatch: gateway has ${d.mchTransactionRef} / ${d.requestId}`
    : d.currencyCode?.toUpperCase() !== p.currency
      ? `currency mismatch: expected ${p.currency}, got ${d.currencyCode}`
      : Math.abs(d.amount - p.amount) > 0.005
        ? `amount mismatch: expected ${p.amount}, got ${d.amount}`
        : null;

  return tx(async (c) => {
    const upd = await c.query<PaymentRow>(
      `update payments set status = $2, provider_status = $3, provider_method = $4, provider_txn_id = $5,
              failure_reason = $6, settled_at = now(), check_count = check_count + 1,
              last_checked_at = now(), updated_at = now()
        where id = $1 and status in ('initiated', 'pending') returning *`,
      [p.id, mismatch ? 'mismatch' : 'successful', d.status, d.paymentMethod, d.transactionId, mismatch],
    );
    const settled = upd.rows[0];
    if (settled?.status === 'successful') {
      await c.query('update nominees set vote_count = vote_count + $2, updated_at = now() where id = $1', [settled.nominee_id, settled.votes]);
    }
    if (mismatch) console.error(JSON.stringify({ level: 'error', at: 'settlePayment', ref: p.reference, mismatch }));
    return settled ?? (await c.query<PaymentRow>('select * from payments where id = $1', [p.id])).rows[0] ?? null;
  });
}

/** Re-read a payment unless it was checked in the last `minIntervalSeconds`. */
async function settleIfDueRow(p: PaymentRow, minIntervalSeconds: number, refresh = false): Promise<PaymentRow> {
  if (isFinal(p.status)) return p;
  const due = !p.last_checked_at || Date.now() - new Date(p.last_checked_at).getTime() > minIntervalSeconds * 1000;
  return due ? ((await settlePayment(p.id, { refresh })) ?? p) : p;
}

/** From a public page (payment page / poller). Throttled per payment. */
export async function settleIfDue(reference: string, minIntervalSeconds = 4): Promise<PaymentRow | null> {
  const p = await queryOne<PaymentRow>('select * from payments where reference = $1', [reference]);
  return p ? settleIfDueRow(p, minIntervalSeconds) : null;
}

/**
 * From a Tranzak notification. Unknown request ids are dropped without
 * calling Tranzak, and known ones are re-read at most every 3 s, so a
 * replayed or forged notification can neither count votes nor burn quota.
 */
export async function settleByProviderRef(providerRef: string): Promise<PaymentRow | null> {
  const p = await queryOne<PaymentRow>('select * from payments where provider_ref = $1', [providerRef]);
  return p ? settleIfDueRow(p, 3) : null;
}

/**
 * Re-check payments nobody is watching. Called every 5 minutes by the
 * Netlify scheduled function. Runs at most once a minute however often
 * it is hit, so the endpoint can be public.
 */
export async function reconcilePending(limit = 40): Promise<{ checked: number; settled: number; skipped?: boolean }> {
  if (!(await rateLimit('reconcile', 'global', 1, 60))) return { checked: 0, settled: 0, skipped: true };
  const due = await query<PaymentRow>(
    `select * from payments
      where status in ('initiated', 'pending') and provider_ref is not null
        and created_at < now() - interval '90 seconds'
        and (last_checked_at is null or last_checked_at < now() - interval '2 minutes')
      order by created_at limit $1`,
    [limit],
  );
  let settled = 0;
  for (const p of due) {
    // Older than 3 minutes: ask Tranzak to re-poll the operator, not just read its cache.
    const stale = Date.now() - new Date(p.created_at).getTime() > 180_000;
    const r = await settlePayment(p.id, { refresh: stale });
    if (r?.status === 'successful') settled++;
  }
  // Payments that never reached Tranzak (crash mid-request) are closed after an hour.
  await query(
    `update payments set status = 'failed', failure_reason = 'Never reached the gateway', updated_at = now()
      where status = 'initiated' and provider_ref is null and created_at < now() - interval '1 hour'`,
  );
  await query(`delete from rate_limits where window_start < now() - interval '2 days'`);
  return { checked: due.length, settled };
}
