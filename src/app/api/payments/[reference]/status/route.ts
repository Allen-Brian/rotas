import { NextResponse } from 'next/server';

import { isFinal, settleIfDue } from '@/lib/payments';

export const dynamic = 'force-dynamic';

/** Minimal status for the payment page's poller. Reveals nothing personal. */
export async function GET(_req: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!/^RV-[A-Z0-9]{8}$/.test(reference)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const p = await settleIfDue(reference, 4);
  if (!p) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json(
    { status: p.status, final: isFinal(p.status) },
    { headers: { 'cache-control': 'no-store' } },
  );
}
