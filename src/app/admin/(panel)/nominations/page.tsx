import Link from 'next/link';

import { Flash, PageTitle, sp, StatusBadge, type SearchParams } from '@/components/admin-ui';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';
import { fmtDateTimeShort } from '@/lib/format';
import { formatPhone } from '@/lib/phone';

import { reviewNomination } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nominations' };

const STATUSES = ['pending', 'approved', 'duplicate', 'rejected', 'all'] as const;

export default async function NominationsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdmin();
  const params = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp(params.status) ?? '') ? sp(params.status)! : 'pending';
  const category = Number(sp(params.category)) || null;
  const returnTo = `/admin/nominations?status=${status}${category ? `&category=${category}` : ''}`;

  const [rows, categories, nominees, counts] = await Promise.all([
    query<{
      id: string; reference: string; category_id: number; award: string; label: string; nominee_name: string;
      nominee_organisation: string | null; nominee_phone: string | null; nominee_email: string | null; reason: string;
      nominator_name: string; nominator_phone: string; nominator_email: string | null; status: string;
      linked_name: string | null; review_note: string | null; reviewed_by: string | null; created_at: Date; same_name: number;
    }>(
      `select m.*, c.award_en as award, c.label_en as label, n.name as linked_name,
              (select count(*)::int from nominations x where x.category_id = m.category_id
                 and lower(x.nominee_name) = lower(m.nominee_name)) as same_name
         from nominations m
         join categories c on c.id = m.category_id
         left join nominees n on n.id = m.nominee_id
        where ($1 = 'all' or m.status = $1) and ($2::int is null or m.category_id = $2)
        order by m.created_at desc limit 300`,
      [status, category],
    ),
    query<{ id: number; label_en: string }>('select id, label_en from categories order by sort_order'),
    query<{ id: string; name: string; category_id: number }>('select id, name, category_id from nominees order by name'),
    query<{ status: string; n: number }>('select status, count(*)::int as n from nominations group by status'),
  ]);
  const count = (s: string) => (s === 'all' ? counts.reduce((a, c) => a + c.n, 0) : counts.find((c) => c.status === s)?.n ?? 0);
  const canEdit = user.role === 'admin';

  return (
    <>
      <PageTitle title="Nominations" sub="Review public nominations. Approving one puts the nominee on the ballot." />
      <Flash ok={sp(params.ok)} error={sp(params.error)} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/nominations?status=${s}${category ? `&category=${category}` : ''}`}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${status === s ? 'bg-ink text-white' : 'bg-white ring-1 ring-slate-200'}`}
          >
            {s} <span className="opacity-60">{count(s)}</span>
          </Link>
        ))}
        <form className="ml-auto">
          <input type="hidden" name="status" value={status} />
          <select name="category" defaultValue={category ?? ''} className="field !w-auto !py-1.5 text-sm">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.label_en}</option>)}
          </select>
          <button className="btn btn-outline ml-2 !px-3 !py-1.5 text-sm">Filter</button>
        </form>
      </div>

      <div className="space-y-3">
        {rows.length === 0 && <p className="rounded-2xl bg-white p-8 text-center text-muted ring-1 ring-slate-200">Nothing here.</p>}
        {rows.map((r) => (
          <article key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-deep">{r.label} · {r.award}</p>
                <h3 className="mt-1 text-lg font-semibold">
                  {r.nominee_name}
                  {r.nominee_organisation && <span className="font-normal text-muted"> · {r.nominee_organisation}</span>}
                </h3>
                <p className="text-xs text-muted">
                  {r.reference} · {fmtDateTimeShort(r.created_at)}
                  {r.same_name > 1 && <span className="ml-2 badge bg-blue-50 text-blue-700">{r.same_name} nominations for this name</span>}
                </p>
              </div>
              <div className="text-right">
                <StatusBadge status={r.status} />
                {r.linked_name && <p className="mt-1 text-xs text-muted">→ {r.linked_name}</p>}
              </div>
            </div>

            <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm">{r.reason}</p>

            <div className="mt-3 grid gap-2 text-xs text-muted sm:grid-cols-2">
              <p>
                <span className="font-semibold text-ink">Nominee contact:</span>{' '}
                {[r.nominee_phone && formatPhone(r.nominee_phone), r.nominee_email].filter(Boolean).join(' · ') || '-'}
              </p>
              <p>
                <span className="font-semibold text-ink">Nominated by:</span> {r.nominator_name} · {formatPhone(r.nominator_phone)}
                {r.nominator_email && ` · ${r.nominator_email}`}
              </p>
            </div>
            {r.review_note && <p className="mt-2 text-xs text-muted">Note: {r.review_note} ({r.reviewed_by})</p>}

            {canEdit && (
              <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
                {r.status === 'pending' ? (
                  <>
                    <form action={reviewNomination}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <button name="decision" value="approve_new" className="btn btn-ink !px-4 !py-2 text-sm">
                        Approve → add to ballot
                      </button>
                    </form>
                    <form action={reviewNomination} className="flex gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <select name="nominee_id" required className="field !w-56 !py-2 text-sm" defaultValue="">
                        <option value="" disabled>Same as existing nominee…</option>
                        {nominees.filter((n) => n.category_id === r.category_id).map((n) => (
                          <option key={n.id} value={n.id}>{n.name}</option>
                        ))}
                      </select>
                      <button name="decision" value="link" className="btn btn-outline !px-4 !py-2 text-sm">Link</button>
                    </form>
                    <form action={reviewNomination} className="ml-auto flex gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <input name="note" placeholder="Reason (optional)" maxLength={500} className="field !w-48 !py-2 text-sm" />
                      <button name="decision" value="duplicate" className="btn btn-outline !px-4 !py-2 text-sm">Duplicate</button>
                      <button name="decision" value="reject" className="btn btn-outline !px-4 !py-2 text-sm text-red-700">Reject</button>
                    </form>
                  </>
                ) : (
                  <form action={reviewNomination}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <button name="decision" value="reopen" className="btn btn-outline !px-4 !py-2 text-sm">Move back to pending</button>
                  </form>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
