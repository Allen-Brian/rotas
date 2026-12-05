import Link from 'next/link';

import { Mark } from '@/components/brand';
import { requireAdmin } from '@/lib/admin-auth';
import { queryOne } from '@/lib/db';
import { gatewayStatus } from '@/lib/tranzak';

import { logoutAction } from '../actions';

export const dynamic = 'force-dynamic';

const NAV = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/nominations', label: 'Nominations' },
  { href: '/admin/nominees', label: 'Nominees' },
  { href: '/admin/payments', label: 'Payments' },
  { href: '/admin/results', label: 'Results' },
  { href: '/admin/settings', label: 'Settings' },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const pending = await queryOne<{ n: number }>(`select count(*)::int as n from nominations where status = 'pending'`);
  const mode = gatewayStatus().mode;
  const modeStyle =
    mode === 'live' ? 'bg-emerald-100 text-emerald-800' : mode === 'not-configured' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800';

  return (
    <div className="min-h-screen">
      <header className="no-print border-b border-slate-200 bg-ink text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-2">
            <Mark className="h-8 w-8" />
            <span className="font-display font-bold">ROTAS Admin</span>
          </Link>
          <nav className="flex flex-wrap gap-1">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-lg px-3 py-1.5 text-sm text-white/80 hover:bg-white/10 hover:text-white">
                {n.label}
                {n.href === '/admin/nominations' && (pending?.n ?? 0) > 0 && (
                  <span className="ml-1.5 rounded-full bg-gold px-1.5 text-xs font-bold text-ink">{pending?.n}</span>
                )}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className={`badge ${modeStyle}`} title="Payment gateway mode">Gateway: {mode}</span>
            <a href="/" target="_blank" className="text-white/70 hover:text-white">View site ↗</a>
            <span className="text-white/50">{user.name}{user.role === 'viewer' ? ' (read-only)' : ''}</span>
            <form action={logoutAction}>
              <button className="rounded-lg border border-white/20 px-3 py-1 text-white/80 hover:bg-white/10">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}
