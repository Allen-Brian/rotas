import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Flash, PageTitle, sp, StatusBadge, type SearchParams } from '@/components/admin-ui';
import { requireAdmin } from '@/lib/admin-auth';
import { query, queryOne } from '@/lib/db';
import { fmtDateTimeShort, fmtNumber, fmtXaf } from '@/lib/format';
import { formatPhone } from '@/lib/phone';

import { removePhoto, setNomineeActive } from '../../../actions';
import { NomineeForm } from '../nominee-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit nominee' };

export default async function EditNominee({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const user = await requireAdmin();
  const { id } = await params;
  const flash = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const n = await queryOne<{
    id: string; slug: string; name: string; organisation: string | null; bio_en: string | null; bio_fr: string | null;
    image_id: string | null; category_id: number; vote_count: number; active: boolean; award: string;
  }>(
    `select n.*, n.vote_count::int as vote_count, c.award_en as award
       from nominees n join categories c on c.id = n.category_id where n.id = $1`,
    [id],
  );
  if (!n) notFound();

  const [categories, payments, sources, revenue] = await Promise.all([
    query<{ id: number; label_en: string; group_key: string }>('select id, label_en, group_key from categories order by sort_order'),
    query<{ id: string; reference: string; votes: number; amount: number; status: string; voter_phone: string; voter_name: string | null; created_at: Date }>(
      `select id, reference, votes, amount, status, voter_phone, voter_name, created_at
         from payments where nominee_id = $1 order by created_at desc limit 50`,
      [id],
    ),
    query<{ reference: string; nominator_name: string }>(
      `select reference, nominator_name from nominations where nominee_id = $1 order by created_at`,
      [id],
    ),
    queryOne<{ revenue: number; voters: number }>(
      `select coalesce(sum(amount), 0)::int as revenue, count(distinct voter_phone)::int as voters
         from payments where nominee_id = $1 and status = 'successful'`,
      [id],
    ),
  ]);
  const canEdit = user.role === 'admin';

  return (
    <>
      <Link href="/admin/nominees" className="text-sm text-muted hover:text-ink">← Nominees</Link>
      <PageTitle title={n.name} sub={n.award}>
        <div className="flex gap-2">
          <a href={`/en/vote/${n.slug}`} target="_blank" className="btn btn-outline !px-4 !py-2 text-sm">Public page ↗</a>
          {canEdit && (
            <form action={setNomineeActive}>
              <input type="hidden" name="id" value={n.id} />
              <input type="hidden" name="active" value={String(!n.active)} />
              <button className="btn btn-outline !px-4 !py-2 text-sm">{n.active ? 'Hide from ballot' : 'Show on ballot'}</button>
            </form>
          )}
        </div>
      </PageTitle>
      <Flash ok={sp(flash.ok)} error={sp(flash.error)} />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <NomineeForm categories={categories} values={n} disabled={!canEdit} />
          {canEdit && n.image_id && (
            <form action={removePhoto} className="mt-3">
              <input type="hidden" name="id" value={n.id} />
              <button className="text-sm text-red-700 hover:underline">Remove photo</button>
            </form>
          )}
        </section>

        <div className="space-y-6">
          <section className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-center">
            <div><p className="font-display text-2xl font-bold">{fmtNumber(n.vote_count)}</p><p className="text-xs text-muted">votes</p></div>
            <div><p className="font-display text-2xl font-bold">{fmtNumber(revenue?.voters ?? 0)}</p><p className="text-xs text-muted">voters</p></div>
            <div><p className="font-display text-xl font-bold">{fmtXaf(revenue?.revenue ?? 0)}</p><p className="text-xs text-muted">raised</p></div>
          </section>
          {sources.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-semibold">From nominations</h2>
              <ul className="mt-2 space-y-1 text-muted">
                {sources.map((s) => <li key={s.reference}>{s.reference} · {s.nominator_name}</li>)}
              </ul>
            </section>
          )}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">Recent payments</h2>
            <table className="admin-table mt-2">
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td><p className="font-mono text-xs">{p.reference}</p><p className="text-xs text-muted">{fmtDateTimeShort(p.created_at)}</p></td>
                    <td className="text-xs">{p.voter_name ?? '-'}<br />{formatPhone(p.voter_phone)}</td>
                    <td className="text-right">{fmtNumber(p.votes)}<br /><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
                {payments.length === 0 && <tr><td className="text-muted">No payments yet.</td></tr>}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </>
  );
}
