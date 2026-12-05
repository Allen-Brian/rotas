import { NextResponse } from 'next/server';

import { queryOne } from '@/lib/db';
import { gatewayStatus } from '@/lib/tranzak';

export const dynamic = 'force-dynamic';

/**
 * Setup check for whoever deploys the site. Says only yes/no: never a
 * value, a key or an email address.
 *   GET /api/health
 */
export async function GET() {
  const email = process.env.ADMIN_EMAIL?.trim() ?? '';
  const password = process.env.ADMIN_PASSWORD?.trim() ?? '';
  const out: Record<string, unknown> = {
    database: process.env.DATABASE_URL ? 'DATABASE_URL' : process.env.NETLIFY_DB_URL ? 'NETLIFY_DB_URL' : 'missing',
    adminEmailSet: email.length > 0,
    adminEmailLooksValid: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    adminPasswordSet: password.length > 0,
    adminPasswordLongEnough: password.length >= 12,
    payments: gatewayStatus().mode,
  };
  try {
    const row = await queryOne<{ categories: number; admins: number }>(
      `select (select count(*) from categories)::int as categories,
              (select count(*) from admin_users where active)::int as admins`,
    );
    out.tables = 'ok';
    out.categories = row?.categories ?? 0;
    out.adminAccounts = row?.admins ?? 0;
  } catch (e) {
    out.tables = e instanceof Error && /does not exist/.test(e.message) ? 'missing (migrations not applied)' : 'database unreachable';
  }
  return NextResponse.json(out, { headers: { 'cache-control': 'no-store' } });
}
