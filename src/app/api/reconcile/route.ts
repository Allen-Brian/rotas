import { NextResponse } from 'next/server';

import { reconcilePending } from '@/lib/payments';
import { gatewayStatus } from '@/lib/tranzak';

export const dynamic = 'force-dynamic';

/**
 * Re-checks unconfirmed payments with Tranzak. Called every 5 minutes by
 * netlify/functions/reconcile.mts. Deliberately needs no secret: it only
 * makes the app ask Tranzak about payments it already has, and it runs at
 * most once a minute no matter how often it is called.
 *
 * Until Tranzak keys are set there is nothing to re-check, so it returns
 * without touching the database. That matters on Netlify Database's Free
 * plan: a query every 5 minutes would keep it from ever sleeping and use
 * up the monthly compute allowance.
 */
export async function POST() {
  if (gatewayStatus().mode === 'not-configured') {
    return NextResponse.json({ checked: 0, settled: 0, skipped: 'payments not configured' });
  }
  return NextResponse.json(await reconcilePending());
}
