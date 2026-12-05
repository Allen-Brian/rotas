import 'server-only';

import { randomUUID } from 'node:crypto';

import { query, queryOne } from './db';
import { safeEqual } from './security';

/**
 * Tranzak payment gateway, per https://docs.developer.tranzak.me/
 * (ported from the SHESA platform and extended).
 *
 * ─── Going live is a key swap ──────────────────────────────────────────
 * Only TRANZAK_APP_ID and TRANZAK_APP_KEY are needed. Tranzak stamps the
 * environment onto the key itself (SAND_… / PROD_…), so the mode and the
 * API host are derived from the key and cannot be mismatched: a sandbox
 * key can only ever talk to the sandbox, a live key only to production.
 * No keys at all = local mock gateway (refused in production).
 *
 * ─── The rule this module enforces ─────────────────────────────────────
 * Only an authenticated read from Tranzak's API (`details` / `refresh`)
 * ever decides that money moved. Notifications are unsigned - the
 * optional `authKey` is a static value in the body - so a notification is
 * a prompt to go and look, never an instruction to count votes.
 */

export type GatewayMode = 'mock' | 'sandbox' | 'live';

export interface GatewayRequest {
  readonly requestId: string;
  readonly status: string;
  readonly amount: number;
  readonly currencyCode: string;
  readonly mchTransactionRef: string | null;
  readonly transactionId: string | null;
  readonly paymentMethod: string | null;
  readonly checkoutUrl: string | null;
}

export interface ChargeInput {
  readonly amount: number;
  readonly currency: string;
  readonly description: string;
  /** Our reference (max 32 chars for direct charges, unique for 30 days at Tranzak). */
  readonly mchTransactionRef: string;
  readonly returnUrl: string;
  readonly callbackUrl: string;
  /** E.164 Cameroon number, e.g. +237677123456 */
  readonly phone: string;
}

/* ── Status mapping (docs: "Payment Request Status Codes") ─────────── */

export const SUCCESS_STATUS = 'SUCCESSFUL';

export function classifyStatus(status: string): 'successful' | 'failed' | 'cancelled' | 'pending' {
  const s = status.toUpperCase();
  if (s === 'SUCCESSFUL') return 'successful';
  if (s === 'FAILED') return 'failed';
  if (s === 'CANCELLED' || s === 'CANCELLED_BY_PAYER' || s === 'CANCELLED/REFUNDED') return 'cancelled';
  // PENDING, PAYMENT_IN_PROGRESS, PAYER_REDIRECT_REQUIRED
  return 'pending';
}

/* ── Configuration ─────────────────────────────────────────────────── */

const BASE_URL = { sandbox: 'https://sandbox.dsapi.tranzak.me', live: 'https://dsapi.tranzak.me' } as const;

interface Config {
  readonly mode: GatewayMode;
  readonly baseUrl: string;
  readonly appId: string;
  readonly appKey: string;
  /** Optional. If set, notifications must carry it; if unset, they are still only hints. */
  readonly webhookAuthKey: string | null;
  readonly payerFeePercent: number;
}

export class GatewayNotConfigured extends Error {}

/** Tranzak answered and said no (success=false). Safe to retry another way: nothing was created. */
export class GatewayRefused extends Error {}

export function gatewayConfig(): Config {
  const appId = process.env.TRANZAK_APP_ID?.trim() ?? '';
  const appKey = process.env.TRANZAK_APP_KEY?.trim() ?? '';
  const fee = Number(process.env.TRANZAK_PAYER_FEE_PERCENT ?? 100);
  const payerFeePercent = Number.isFinite(fee) ? Math.min(100, Math.max(0, fee)) : 100;
  const webhookAuthKey = process.env.TRANZAK_WEBHOOK_AUTH_KEY?.trim() || null;

  if (!appId && !appKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new GatewayNotConfigured('Tranzak keys are not set (TRANZAK_APP_ID, TRANZAK_APP_KEY).');
    }
    return { mode: 'mock', baseUrl: '', appId: 'mock', appKey: 'mock', webhookAuthKey, payerFeePercent };
  }
  if (!appId || !appKey) {
    throw new GatewayNotConfigured('Set both TRANZAK_APP_ID and TRANZAK_APP_KEY.');
  }
  const mode: GatewayMode | null = appKey.startsWith('PROD_') ? 'live' : appKey.startsWith('SAND_') ? 'sandbox' : null;
  if (!mode) {
    throw new GatewayNotConfigured('TRANZAK_APP_KEY must start with SAND_ (sandbox) or PROD_ (live).');
  }
  return { mode, baseUrl: BASE_URL[mode], appId, appKey, webhookAuthKey, payerFeePercent };
}

/** Mode for display; never throws. */
export function gatewayStatus(): { mode: GatewayMode | 'not-configured'; error?: string } {
  try {
    return { mode: gatewayConfig().mode };
  } catch (e) {
    return { mode: 'not-configured', error: e instanceof Error ? e.message : String(e) };
  }
}

/** If an auth key is configured, the notification must carry it. */
export function webhookKeyAccepted(provided: string): boolean {
  const expected = gatewayConfig().webhookAuthKey;
  return expected === null || safeEqual(provided, expected);
}

/* ── HTTP ──────────────────────────────────────────────────────────── */

let cachedToken: { token: string; refreshAfter: number; key: string } | null = null;

async function token(cfg: Config): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.key === cfg.appId + cfg.mode && now < cachedToken.refreshAfter) return cachedToken.token;

  const res = await fetch(`${cfg.baseUrl}/auth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ appId: cfg.appId, appKey: cfg.appKey }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { success?: boolean; data?: { token?: string; expiresIn?: number } } | null;
  if (!res.ok || !body?.success || !body.data?.token) {
    // Never log the body: an auth failure can echo credentials.
    throw new Error(`Tranzak auth failed (${cfg.mode}, HTTP ${res.status}). Check TRANZAK_APP_ID / TRANZAK_APP_KEY.`);
  }
  // Docs: reuse until at least 90% of expiresIn; we refresh at 75% for margin.
  cachedToken = { token: body.data.token, refreshAfter: now + (body.data.expiresIn ?? 3600) * 750, key: cfg.appId + cfg.mode };
  return cachedToken.token;
}

async function call<T>(cfg: Config, path: string, body?: unknown): Promise<T> {
  const send = async (t: string) =>
    fetch(`${cfg.baseUrl}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: `Bearer ${t}`,
        'X-App-ID': cfg.appId,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });

  let res = await send(await token(cfg));
  if (res.status === 401) {
    cachedToken = null; // expired between check and call: one retry with a fresh token
    res = await send(await token(cfg));
  }
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; errorMsg?: string; errorCode?: number } | null;
  // Tranzak can answer HTTP 200 with success=false; the reason is in errorMsg.
  if (!res.ok || !json?.success || json.data === undefined) {
    const E = json && json.success === false ? GatewayRefused : Error;
    throw new E(`Tranzak ${path} failed (HTTP ${res.status}${json?.errorCode ? `, code ${json.errorCode}` : ''})${json?.errorMsg ? `: ${json.errorMsg}` : ''}`);
  }
  return json.data;
}

interface RawRequest {
  requestId: string;
  status: string;
  amount: number;
  currencyCode: string;
  mchTransactionRef?: string | null;
  transactionId?: string | null;
  payer?: { paymentMethod?: string | null } | null;
  links?: { paymentAuthUrl?: string | null } | null;
}

const toRequest = (r: RawRequest): GatewayRequest => ({
  requestId: r.requestId,
  status: r.status,
  amount: Number(r.amount),
  currencyCode: r.currencyCode,
  mchTransactionRef: r.mchTransactionRef ?? null,
  transactionId: r.transactionId ?? null,
  paymentMethod: r.payer?.paymentMethod ?? null,
  checkoutUrl: r.links?.paymentAuthUrl ?? null,
});

/* ── Operations ────────────────────────────────────────────────────── */

/**
 * Open a charge. First tries the direct mobile-wallet charge (Tranzak
 * pushes a USSD prompt to the voter's MTN / Orange phone, no redirect).
 * If Tranzak refuses it, falls back to the hosted web checkout with a
 * distinct reference (`…-W`), since references must be unique.
 */
export async function openCharge(input: ChargeInput): Promise<GatewayRequest & { channel: 'push' | 'web' }> {
  const cfg = gatewayConfig();
  if (cfg.mode === 'mock') return mockOpen(input);

  const common = {
    amount: input.amount,
    currencyCode: input.currency,
    description: input.description.slice(0, 255),
    returnUrl: input.returnUrl,
    cancelUrl: input.returnUrl,
    callbackUrl: input.callbackUrl,
    payerNote: 'ROTAS Awards vote',
    payerFeePercentage: cfg.payerFeePercent,
  };
  try {
    const raw = await call<RawRequest>(cfg, '/xp021/v1/request/create-mobile-wallet-charge', {
      ...common,
      mchTransactionRef: input.mchTransactionRef,
      mobileWalletNumber: input.phone.replace(/^\+/, ''),
    });
    return { ...toRequest(raw), channel: 'push' };
  } catch (err) {
    // Only an explicit refusal falls back. A timeout may mean the USSD prompt
    // was already sent; opening a second charge could bill the voter twice.
    if (!(err instanceof GatewayRefused)) throw err;
    console.warn(JSON.stringify({ level: 'warn', at: 'openCharge', msg: 'direct charge refused, using web checkout', error: String(err) }));
    const raw = await call<RawRequest>(cfg, '/xp021/v1/request/create', {
      ...common,
      mchTransactionRef: `${input.mchTransactionRef}-W`,
    });
    if (!raw.links?.paymentAuthUrl) throw new Error('Tranzak returned no paymentAuthUrl');
    return { ...toRequest(raw), channel: 'web' };
  }
}

/** Read the current state. `refresh` forces Tranzak to re-poll the operator first. */
export async function fetchDetails(requestId: string, refresh = false): Promise<GatewayRequest> {
  const cfg = gatewayConfig();
  if (cfg.mode === 'mock') return mockDetails(requestId);
  if (refresh) {
    return toRequest(await call<RawRequest>(cfg, '/xp021/v1/request/refresh-transaction-status', { requestId }));
  }
  return toRequest(await call<RawRequest>(cfg, `/xp021/v1/request/details?${new URLSearchParams({ requestId })}`));
}

/* ── Local mock (no keys, never in production) ─────────────────────── */
// Mirrors Tranzak's sandbox test numbers so behaviour matches before keys exist:
//   674000000 / 690000000 → FAILED
//   674000001 / 690000001 → stays PAYMENT_IN_PROGRESS
//   674000002 / 690000002 → PAYER_REDIRECT_REQUIRED (finish on checkout page)
//   any other number      → PENDING until approved on /dev/mock-checkout

async function mockOpen(input: ChargeInput): Promise<GatewayRequest & { channel: 'push' | 'web' }> {
  const local = input.phone.replace(/^\+237/, '');
  const status =
    local === '674000000' || local === '690000000' ? 'FAILED'
    : local === '674000001' || local === '690000001' ? 'PAYMENT_IN_PROGRESS'
    : local === '674000002' || local === '690000002' ? 'PAYER_REDIRECT_REQUIRED'
    : 'PENDING';
  const requestId = `MOCK-${randomUUID()}`;
  await query(
    'insert into dev_mock_requests (request_id, payment_id, amount, currency, status) values ($1, $2, $3, $4, $5)',
    [requestId, input.mchTransactionRef, input.amount, input.currency, status],
  );
  const checkoutUrl = `/dev/mock-checkout?rid=${encodeURIComponent(requestId)}&return=${encodeURIComponent(input.returnUrl)}`;
  return {
    requestId, status, amount: input.amount, currencyCode: input.currency,
    mchTransactionRef: input.mchTransactionRef, transactionId: null, paymentMethod: null,
    checkoutUrl, channel: 'push',
  };
}

async function mockDetails(requestId: string): Promise<GatewayRequest> {
  const row = await queryOne<{ request_id: string; payment_id: string; amount: number; currency: string; status: string }>(
    'select * from dev_mock_requests where request_id = $1',
    [requestId],
  );
  if (!row) throw new Error('mock request not found');
  return {
    requestId: row.request_id, status: row.status, amount: row.amount, currencyCode: row.currency,
    mchTransactionRef: row.payment_id,
    transactionId: row.status === SUCCESS_STATUS ? `MOCKTXN-${row.request_id.slice(-6)}` : null,
    paymentMethod: row.status === SUCCESS_STATUS ? 'MTN Mobile Money (mock)' : null,
    // Null keeps the URL stored at creation, which carries the return link.
    checkoutUrl: null,
  };
}
