import { NextResponse, type NextRequest } from 'next/server';

import { settleByProviderRef } from '@/lib/payments';
import { webhookKeyAccepted } from '@/lib/tranzak';

export const dynamic = 'force-dynamic';

/**
 * Tranzak Payment Notification (TPN) endpoint. Tranzak posts here because
 * every charge is opened with `callbackUrl` = this URL, so no dashboard
 * webhook setup is needed (the docs advise using one or the other).
 *
 * Only `resourceId` is read. The posted status is ignored on purpose:
 * notifications are unsigned, so a status in the body could be forged.
 * settleByProviderRef() looks the request up in our own table (unknown ids
 * stop there) and re-reads it from Tranzak's authenticated API, at most
 * every 3 s per payment.
 *
 * If TRANZAK_WEBHOOK_AUTH_KEY is set (the key you configured on Tranzak),
 * a notification must also carry it; that only saves API calls, it is not
 * what makes counting safe.
 *
 * Always 200: settlement is idempotent, and the payment page plus the
 * 5-minute reconciler cover anything missed.
 */
export async function POST(req: NextRequest) {
  const ok = NextResponse.json({ received: true });
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return ok;
  }

  const resource = (body.resource ?? {}) as Record<string, unknown>;
  const requestId =
    typeof body.resourceId === 'string' && body.resourceId
      ? body.resourceId
      : typeof resource.requestId === 'string'
        ? resource.requestId
        : null;
  if (!requestId || requestId.length > 100) return ok;

  try {
    if (!webhookKeyAccepted(typeof body.authKey === 'string' ? body.authKey : '')) {
      console.warn(JSON.stringify({ level: 'warn', at: 'webhook', msg: 'authKey mismatch', requestId }));
      return ok;
    }
    await settleByProviderRef(requestId);
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', at: 'webhook', requestId, error: String(err) }));
  }
  return ok;
}
