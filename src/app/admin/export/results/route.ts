import { currentAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';

import { csv } from '../csv';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await currentAdmin())) return new Response('Unauthorized', { status: 401 });
  const rows = await query<Record<string, unknown>>(
    `select c.label_en as category, c.award_en as award,
            rank() over (partition by c.id order by coalesce(sum(p.votes), 0) desc)::int as rank,
            n.name as nominee, n.organisation,
            coalesce(sum(p.votes), 0)::int as votes, count(p.id)::int as payments,
            coalesce(sum(p.amount), 0)::int as amount_xaf
       from categories c
       join nominees n on n.category_id = c.id and n.active
       left join payments p on p.nominee_id = n.id and p.status = 'successful'
      group by c.id, n.id
      order by c.sort_order, votes desc`,
  );
  return csv(rows, `rotas-results-${new Date().toISOString().slice(0, 10)}.csv`);
}
