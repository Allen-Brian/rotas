import Link from 'next/link';

import { Flash, PageTitle, sp, type SearchParams } from '@/components/admin-ui';
import { NomineeAvatar } from '@/components/nominee-avatar';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';
import { fmtNumber } from '@/lib/format';

import { NomineeForm } from './nominee-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nominees' };

export default async function NomineesPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdmin();
  const params = await searchParams;

  const [categories, nominees] = await Promise.all([
    query<{ id: number; label_en: string; award_en: string; group_key: string }>(
      'select id, label_en, award_en, group_key from categories order by sort_order',
    ),
    query<{ id: string; name: string; organisation: string | null; image_id: string | null; category_id: number; vote_count: number; active: boolean }>(
      `select id, name, organisation, image_id, category_id, vote_count::int as vote_count, active
         from nominees order by vote_count desc, name`,
    ),
  ]);

  return (
    <>
      <PageTitle title="Nominees" sub={`${nominees.filter((n) => n.active).length} on the ballot across ${categories.length} categories`} />
      <Flash ok={sp(params.ok)} error={sp(params.error)} />

      {user.role === 'admin' && (
        <details className="mb-8 rounded-2xl border border-slate-200 bg-white p-5">
          <summary className="cursor-pointer font-semibold">+ Add a nominee directly</summary>
          <div className="mt-4"><NomineeForm categories={categories} /></div>
        </details>
      )}

      <div className="space-y-6">
        {categories.map((c) => {
          const list = nominees.filter((n) => n.category_id === c.id);
          return (
            <section key={c.id} className="rounded-2xl border border-slate-200 bg-white">
              <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <div>
                  <p className="font-semibold">{c.award_en}</p>
                  <p className="text-xs text-muted">{c.label_en}</p>
                </div>
                <span className={`badge ${list.length ? 'bg-slate-100' : 'bg-amber-100 text-amber-800'}`}>
                  {list.length} nominee{list.length === 1 ? '' : 's'}
                </span>
              </header>
              {list.length > 0 && (
                <ul className="divide-y divide-slate-100">
                  {list.map((n) => (
                    <li key={n.id}>
                      <Link href={`/admin/nominees/${n.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                        <NomineeAvatar name={n.name} imageId={n.image_id} className="h-10 w-10 text-sm" />
                        <div className="min-w-0 flex-1">
                          <p className={`font-medium ${n.active ? '' : 'text-muted line-through'}`}>{n.name}</p>
                          {n.organisation && <p className="truncate text-xs text-muted">{n.organisation}</p>}
                        </div>
                        {!n.image_id && <span className="badge bg-amber-50 text-amber-700">no photo</span>}
                        {!n.active && <span className="badge bg-slate-100 text-slate-600">hidden</span>}
                        <span className="w-24 text-right font-semibold">{fmtNumber(n.vote_count)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
