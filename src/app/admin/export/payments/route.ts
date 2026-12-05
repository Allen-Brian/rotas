import { currentAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';

import { csv } from '../csv';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await currentAdmin())) return new Response('Unauthorized', { status: 401 });
  const status = new URL(req.url).searchParams.get('status') ?? 'all';
  const rows = await query<Record<string, unknown>>(
    `select p.reference, to_char(p.created_at at time zone 'Africa/Douala', 'YYYY-MM-DD HH24:MI:SS') as created_wat,
            to_char(p.settled_at at time zone 'Africa/Douala', 'YYYY-MM-DD HH24:MI:SS') as settled_wat,
            c.award_en as category, n.name as nominee, p.votes, p.unit_price, p.amount, p.currency,
            p.voter_name, p.voter_phone, p.status, p.mode, p.provider_method, p.provider_ref, p.provider_txn_id, p.failure_reason
       from payments p join nominees n on n.id = p.nominee_id join categories c on c.id = n.category_id
      where $1 = 'all' or p.status = $1
      order by p.created_at`,
    [status],
  );
  return csv(rows, `rotas-payments-${status}-${new Date().toISOString().slice(0, 10)}.csv`);
}
