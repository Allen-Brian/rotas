import Link from 'next/link';

import { PageTitle, StatCard, StatusBadge } from '@/components/admin-ui';
import { requireAdmin } from '@/lib/admin-auth';
import { getSettings, windowState } from '@/lib/awards';
import { query, queryOne } from '@/lib/db';
import { fmtDate, fmtDateTimeShort, fmtNumber, fmtXaf } from '@/lib/format';
import { formatPhone } from '@/lib/phone';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

export default async function Dashboard() {
  await requireAdmin();
  const settings = await getSettings();

  const [money, byStatus, nominations, top, recent, integrity, today] = await Promise.all([
    queryOne<{ revenue: number; votes: number; payments: number; voters: number }>(
      `select coalesce(sum(amount), 0)::int as revenue, coalesce(sum(votes), 0)::int as votes,
              count(*)::int as payments, count(distinct voter_phone)::int as voters
         from payments where status = 'successful'`,
    ),
    query<{ status: string; n: number }>(`select status, count(*)::int as n from payments group by status order by n desc`),
    queryOne<{ pending: number; total: number; nominees: number }>(
      `select count(*) filter (where status = 'pending')::int as pending, count(*)::int as total,
              (select count(*)::int from nominees where active) as nominees
         from nominations`,
    ),
    query<{ name: string; slug: string; votes: number; award: string }>(
      `select n.name, n.slug, n.vote_count::int as votes, c.award_en as award
         from nominees n join categories c on c.id = n.category_id
        where n.active order by n.vote_count desc limit 10`,
    ),
    query<{ id: string; reference: string; votes: number; amount: number; status: string; voter_phone: string; created_at: Date; name: string }>(
      `select p.id, p.reference, p.votes, p.amount, p.status, p.voter_phone, p.created_at, n.name
         from payments p join nominees n on n.id = p.nominee_id
        order by p.created_at desc limit 8`,
    ),
    // The cached tally must equal the ledger. Any row here needs attention.
    query<{ name: string; cached: number; ledger: number }>(
      `select n.name, n.vote_count::int as cached, coalesce(sum(p.votes), 0)::int as ledger
         from nominees n left join payments p on p.nominee_id = n.id and p.status = 'successful'
        group by n.id having n.vote_count <> coalesce(sum(p.votes), 0)`,
    ),
    queryOne<{ revenue: number; votes: number }>(
      `select coalesce(sum(amount), 0)::int as revenue, coalesce(sum(votes), 0)::int as votes
         from payments where status = 'successful' and settled_at >= date_trunc('day', now() at time zone 'Africa/Douala') at time zone 'Africa/Douala'`,
    ),
  ]);

  const nom = windowState(settings.nominations_open_at, settings.nominations_close_at);
  const vote = windowState(settings.voting_open_at, settings.voting_close_at);

  return (
    <>
      <PageTitle title="Dashboard" sub={settings.event_name}>
        <div className="flex gap-2 text-sm">
          <span className="badge bg-white ring-1 ring-slate-200">Nominations: {nom}</span>
          <span className="badge bg-white ring-1 ring-slate-200">Voting: {vote}</span>
        </div>
      </PageTitle>

      {integrity.length > 0 && (
        <div className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200">
          <p className="font-semibold">Tally check failed for {integrity.length} nominee(s). Contact DIRA support.</p>
          <ul className="mt-2 list-disc pl-5">
            {integrity.map((r) => <li key={r.name}>{r.name}: shown {r.cached}, ledger {r.ledger}</li>)}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Revenue (confirmed)" value={fmtXaf(money?.revenue ?? 0)} hint={`Today: ${fmtXaf(today?.revenue ?? 0)}`} />
        <StatCard label="Votes counted" value={fmtNumber(money?.votes ?? 0)} hint={`Today: ${fmtNumber(today?.votes ?? 0)}`} />
        <StatCard label="Paying voters" value={fmtNumber(money?.voters ?? 0)} hint={`${fmtNumber(money?.payments ?? 0)} successful payments`} />
        <StatCard
          label="Nominations"
          value={fmtNumber(nominations?.total ?? 0)}
          hint={`${nominations?.pending ?? 0} awaiting review · ${nominations?.nominees ?? 0} nominees on ballot`}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Top nominees</h2>
            <Link href="/admin/results" className="text-sm text-gold-deep hover:underline">Full results →</Link>
          </div>
          <table className="admin-table mt-3">
            <tbody>
              {top.map((n, i) => (
                <tr key={n.slug}>
                  <td className="w-8 text-muted">{i + 1}</td>
                  <td>
                    <p className="font-medium">{n.name}</p>
                    <p className="text-xs text-muted">{n.award}</p>
                  </td>
                  <td className="text-right font-semibold">{fmtNumber(n.votes)}</td>
                </tr>
              ))}
              {top.length === 0 && <tr><td className="text-muted">No nominees yet.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Latest payments</h2>
            <Link href="/admin/payments" className="text-sm text-gold-deep hover:underline">All payments →</Link>
          </div>
          <table className="admin-table mt-3">
            <tbody>
              {recent.map((p) => (
                <tr key={p.id}>
                  <td>
                    <p className="font-mono text-xs">{p.reference}</p>
                    <p className="text-xs text-muted">{fmtDateTimeShort(p.created_at)}</p>
                  </td>
                  <td>
                    <p>{p.name}</p>
                    <p className="text-xs text-muted">{formatPhone(p.voter_phone)}</p>
                  </td>
                  <td className="text-right">
                    <p>{fmtNumber(p.votes)} votes</p>
                    <StatusBadge status={p.status} />
                  </td>
                </tr>
              ))}
              {recent.length === 0 && <tr><td className="text-muted">No payments yet.</td></tr>}
            </tbody>
          </table>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {byStatus.map((s) => (
              <span key={s.status} className="flex items-center gap-1"><StatusBadge status={s.status} /> {s.n}</span>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <h2 className="font-semibold">Calendar (Douala time)</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <p><span className="text-muted">Nominations:</span> {fmtDate(settings.nominations_open_at, 'en', true)} → {fmtDate(settings.nominations_close_at, 'en', true)}</p>
          <p><span className="text-muted">Voting:</span> {fmtDate(settings.voting_open_at, 'en', true)} → {fmtDate(settings.voting_close_at, 'en', true)}</p>
          <p><span className="text-muted">Ceremony:</span> {fmtDate(settings.ceremony_at, 'en', true)} · {settings.ceremony_venue}</p>
        </div>
      </section>
    </>
  );
}
