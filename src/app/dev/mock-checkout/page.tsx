import { notFound, redirect } from 'next/navigation';

import { query, queryOne } from '@/lib/db';
import { fmtXaf } from '@/lib/format';
import { siteUrl } from '@/lib/site';
import { gatewayStatus } from '@/lib/tranzak';

export const dynamic = 'force-dynamic';

/**
 * Stands in for the voter's phone (USSD approval) and for Tranzak's hosted
 * checkout while no Tranzak keys are set. Only reachable in mock mode, which
 * is refused in production, so it does not exist on the live site.
 */
function mockOnly() {
  if (gatewayStatus().mode !== 'mock') notFound();
}

async function decide(form: FormData) {
  'use server';
  mockOnly();
  const rid = String(form.get('rid'));
  const outcome = String(form.get('outcome'));
  const status = outcome === 'pay' ? 'SUCCESSFUL' : outcome === 'fail' ? 'FAILED' : 'CANCELLED_BY_PAYER';
  await query(
    `update dev_mock_requests set status = $2 where request_id = $1 and status in ('PENDING', 'PAYER_REDIRECT_REQUIRED', 'PAYMENT_IN_PROGRESS')`,
    [rid, status],
  );
  const ret = String(form.get('return') ?? '');
  const site = await siteUrl();
  redirect(ret.startsWith(`${site}/`) ? ret : '/');
}

export default async function MockCheckout({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  mockOnly();
  const { rid = '', return: ret = '' } = await searchParams;
  const req = await queryOne<{ amount: number; status: string }>('select amount, status from dev_mock_requests where request_id = $1', [rid]);
  if (!req) notFound();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#efe9dc] p-4">
      <form action={decide} className="w-full max-w-xs border border-black/10 bg-white p-6 shadow-[6px_6px_0_#1a1a1a]">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[#b4532a]">Dev only · simulated phone</p>
        <p className="mt-3 text-sm text-black/60">Tranzak is asking you to approve:</p>
        <p className="font-display mt-1 text-5xl">{fmtXaf(req.amount)}</p>
        <p className="mt-1 break-all font-mono text-[10px] text-black/40">{rid} · {req.status}</p>
        <input type="hidden" name="rid" value={rid} />
        <input type="hidden" name="return" value={ret} />
        <div className="mt-6 grid gap-2">
          <button name="outcome" value="pay" className="bg-[#1f6b4f] py-3 font-semibold text-white">Approve (enter PIN)</button>
          <button name="outcome" value="fail" className="bg-[#b4532a] py-3 font-semibold text-white">Fail (insufficient balance)</button>
          <button name="outcome" value="cancel" className="border border-black/20 py-3 font-semibold">Cancel</button>
        </div>
      </form>
    </div>
  );
}
