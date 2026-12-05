import { PageTitle } from '@/components/admin-ui';
import { requireAdmin } from '@/lib/admin-auth';
import { getSettings } from '@/lib/awards';
import { query } from '@/lib/db';
import { fmtDate, fmtNumber, percent } from '@/lib/format';

import { PrintButton } from './print-button';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Results' };

/**
 * Printable results sheet: every category, every nominee, ranked, with the
 * tally re-derived from the payment ledger (not the cached counter).
 * This is the document to print and seal when voting closes.
 */
export default async function ResultsPage() {
  const user = await requireAdmin();
  const settings = await getSettings();
  const rows = await query<{ cat_id: number; award: string; label: string; name: string; organisation: string | null; votes: number; payments: number }>(
    `select c.id as cat_id, c.award_en as award, c.label_en as label, n.name, n.organisation,
            coalesce(sum(p.votes), 0)::int as votes, count(p.id)::int as payments
       from categories c
       join nominees n on n.category_id = c.id and n.active
       left join payments p on p.nominee_id = n.id and p.status = 'successful'
      group by c.id, n.id
      order by c.sort_order, votes desc, n.name`,
  );
  const cats = [...new Map(rows.map((r) => [r.cat_id, r])).values()];
  const generated = new Date();

  return (
    <>
      <PageTitle title="Official results" sub={`${settings.event_name} · generated ${fmtDate(generated, 'en', true)} (Douala) by ${user.name}`}>
        <div className="no-print flex gap-2">
          <a href="/admin/export/results" className="btn btn-outline !px-4 !py-2 text-sm">Export CSV</a>
          <PrintButton />
        </div>
      </PageTitle>
      <p className="mb-6 text-sm text-muted">
        Voting window: {fmtDate(settings.voting_open_at, 'en', true)} → {fmtDate(settings.voting_close_at, 'en', true)}.
        Tallies are computed from confirmed payments only.
      </p>

      <div className="grid gap-4 md:grid-cols-2 print:block">
        {cats.map((c) => {
          const list = rows.filter((r) => r.cat_id === c.cat_id);
          const total = list.reduce((s, r) => s + r.votes, 0);
          return (
            <section key={c.cat_id} className="break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5 print:mb-4">
              <p className="text-xs uppercase tracking-wider text-muted">{c.label}</p>
              <h2 className="font-semibold">{c.award}</h2>
              <table className="admin-table mt-2">
                <tbody>
                  {list.map((r, i) => (
                    <tr key={r.name} className={i === 0 && r.votes > 0 ? 'bg-amber-50 font-semibold' : ''}>
                      <td className="w-6">{i + 1}</td>
                      <td>{r.name}{r.organisation && <span className="block text-xs font-normal text-muted">{r.organisation}</span>}</td>
                      <td className="text-right">{fmtNumber(r.votes)}</td>
                      <td className="w-16 text-right text-muted">{percent(r.votes, total)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>
      {cats.length === 0 && <p className="text-muted">No nominees yet.</p>}

      <div className="mt-12 hidden grid-cols-3 gap-8 text-sm print:grid">
        {['ROTAS Foundation', 'Witness', 'DIRA Group (platform)'].map((r) => (
          <div key={r} className="border-t border-black pt-2">{r}<br />Name, signature, date</div>
        ))}
      </div>
    </>
  );
}
