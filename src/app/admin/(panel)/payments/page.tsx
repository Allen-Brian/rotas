import Link from 'next/link';

import { Flash, PageTitle, sp, StatusBadge, type SearchParams } from '@/components/admin-ui';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';
import { fmtDateTimeShort, fmtNumber, fmtXaf } from '@/lib/format';
import { formatPhone, normalizeCameroonMobile } from '@/lib/phone';

import { recheckPayment } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Payments' };

const STATUSES = ['all', 'successful', 'pending', 'initiated', 'failed', 'cancelled', 'expired', 'mismatch'] as const;
const PAGE = 100;

export default async function PaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdmin();
  const params = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp(params.status) ?? '') ? sp(params.status)! : 'all';
  const q = (sp(params.q) ?? '').trim().slice(0, 60);
  const page = Math.max(1, Number(sp(params.page)) || 1);
  const phone = q ? normalizeCameroonMobile(q) : null;

  const where = `($1 = 'all' or p.status = $1)
     and ($2 = '' or p.reference ilike '%' || $2 || '%' or n.name ilike '%' || $2 || '%'
          or p.voter_name ilike '%' || $2 || '%' or p.voter_phone = $3)`;
  const args = [status, q, phone ?? '-'];

  const [rows, totals] = await Promise.all([
    query<{
      id: string; reference: string; votes: number; amount: number; status: string; mode: string; voter_name: string | null;
      voter_phone: string; provider_method: string | null; provider_txn_id: string | null; failure_reason: string | null;
      created_at: Date; settled_at: Date | null; name: string;
    }>(
      `select p.*, n.name from payments p join nominees n on n.id = p.nominee_id
        where ${where} order by p.created_at desc limit ${PAGE} offset ${(page - 1) * PAGE}`,
      args,
    ),
    query<{ n: number; votes: number; amount: number }>(
      `select count(*)::int as n, coalesce(sum(p.votes) filter (where p.status = 'successful'), 0)::int as votes,
              coalesce(sum(p.amount) filter (where p.status = 'successful'), 0)::int as amount
         from payments p join nominees n on n.id = p.nominee_id where ${where}`,
      args,
    ),
  ]);
  const t = totals[0] ?? { n: 0, votes: 0, amount: 0 };
  const qs = (o: Record<string, string | number>) =>
    '/admin/payments?' + new URLSearchParams({ status, q, page: String(page), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) }).toString();
  const returnTo = qs({});

  return (
    <>
      <PageTitle title="Payments" sub={`${fmtNumber(t.n)} payments · ${fmtNumber(t.votes)} votes · ${fmtXaf(t.amount)} confirmed in this view`}>
        <a href={`/admin/export/payments?status=${status}`} className="btn btn-outline !px-4 !py-2 text-sm">Export CSV</a>
      </PageTitle>
      <Flash ok={sp(params.ok)} error={sp(params.error)} />

      <form className="mb-4 flex flex-wrap gap-2">
        <select name="status" defaultValue={status} className="field !w-auto !py-2 text-sm">
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="Reference, phone, voter or nominee" className="field !w-72 !py-2 text-sm" />
        <button className="btn btn-ink !px-4 !py-2 text-sm">Search</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Reference</th><th>Created</th><th>Nominee</th><th>Voter</th>
              <th className="text-right">Votes</th><th className="text-right">Amount</th><th>Status</th><th>Gateway</th><th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="font-mono text-xs">
                  {p.reference}
                  {p.mode !== 'live' && <span className="ml-1 badge bg-amber-50 text-amber-700">{p.mode}</span>}
                </td>
                <td className="whitespace-nowrap text-xs">{fmtDateTimeShort(p.created_at)}</td>
                <td>{p.name}</td>
                <td className="text-xs">{p.voter_name ?? '-'}<br />{formatPhone(p.voter_phone)}</td>
                <td className="text-right">{fmtNumber(p.votes)}</td>
                <td className="whitespace-nowrap text-right">{fmtXaf(p.amount)}</td>
                <td>
                  <StatusBadge status={p.status} />
                  {p.failure_reason && <p className="mt-1 max-w-48 text-xs text-muted">{p.failure_reason}</p>}
                </td>
                <td className="text-xs text-muted">{p.provider_method ?? ''}<br />{p.provider_txn_id ?? ''}</td>
                <td>
                  {user.role === 'admin' && (p.status === 'pending' || p.status === 'initiated') && (
                    <form action={recheckPayment}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <button className="btn btn-outline !px-3 !py-1 text-xs">Re-check</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-muted">No payments match.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex justify-between text-sm">
        {page > 1 ? <Link href={qs({ page: page - 1 })} className="btn btn-outline !py-2">← Newer</Link> : <span />}
        {rows.length === PAGE && <Link href={qs({ page: page + 1 })} className="btn btn-outline !py-2">Older →</Link>}
      </div>
    </>
  );
}
