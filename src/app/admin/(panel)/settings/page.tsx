import { Flash, PageTitle, sp, type SearchParams } from '@/components/admin-ui';
import { requireAdmin } from '@/lib/admin-auth';
import { getSettings } from '@/lib/awards';
import { queryOne } from '@/lib/db';
import { toDoualaInput } from '@/lib/format';
import { gatewayStatus } from '@/lib/tranzak';

import { clearTestVotes, saveSettings } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settings' };

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdmin();
  const params = await searchParams;
  const s = await getSettings();
  const test = await queryOne<{ n: number; votes: number }>(
    `select count(*)::int as n, coalesce(sum(votes) filter (where status = 'successful'), 0)::int as votes
       from payments where mode <> 'live'`,
  );
  const { mode, error: modeError } = gatewayStatus();
  const disabled = user.role !== 'admin';

  return (
    <>
      <PageTitle title="Settings" sub="All times are Douala time (WAT, UTC+1)." />
      <Flash ok={sp(params.ok)} error={sp(params.error)} />

      <form action={saveSettings} className="rounded-2xl border border-slate-200 bg-white p-6">
        <fieldset disabled={disabled} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="event_name">Event name</label>
              <input id="event_name" name="event_name" defaultValue={s.event_name} className="field" maxLength={120} />
            </div>
            <DateField name="nominations_open_at" label="Nominations open" value={s.nominations_open_at} />
            <DateField name="nominations_close_at" label="Nominations close" value={s.nominations_close_at} />
            <DateField name="voting_open_at" label="Voting opens" value={s.voting_open_at} />
            <DateField name="voting_close_at" label="Voting closes" value={s.voting_close_at} />
            <DateField name="ceremony_at" label="Ceremony" value={s.ceremony_at} />
            <div>
              <label className="field-label" htmlFor="ceremony_venue">Venue</label>
              <input id="ceremony_venue" name="ceremony_venue" defaultValue={s.ceremony_venue ?? ''} className="field" maxLength={160} />
            </div>
            <div>
              <label className="field-label" htmlFor="vote_price_xaf">Price per vote (FCFA)</label>
              <input id="vote_price_xaf" name="vote_price_xaf" type="number" min={1} defaultValue={s.vote_price_xaf} className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="max_votes_per_payment">Max votes in one payment</label>
              <input id="max_votes_per_payment" name="max_votes_per_payment" type="number" min={1} max={100000} defaultValue={s.max_votes_per_payment} className="field" />
              <p className="mt-1 text-xs text-muted">Per transaction only. Voters can pay again as often as they like.</p>
            </div>
          </div>
          <label className="flex items-center gap-3">
            <input type="checkbox" name="show_counts" defaultChecked={s.show_counts} className="h-5 w-5 accent-[#c9a24a]" />
            <span>
              <span className="font-semibold">Show live vote counts and percentages publicly</span>
              <span className="block text-xs text-muted">Turn off to keep results secret until the ceremony.</span>
            </span>
          </label>
          <button className="btn btn-ink">Save settings</button>
        </fieldset>
      </form>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Payment gateway</h2>
        <p className="mt-1 text-sm">
          Mode: <strong>{mode}</strong>
          {modeError && <span className="block text-red-700">{modeError}</span>}
        </p>
        <p className="mt-1 text-xs text-muted">
          Decided by the key in TRANZAK_APP_KEY on Netlify: SAND_… = sandbox, PROD_… = live. No keys = not configured. Keys never appear here.
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-red-200 bg-white p-6">
        <h2 className="font-semibold text-red-800">Before launch: clear test votes</h2>
        <p className="mt-1 text-sm text-muted">
          {test?.n ?? 0} test payment(s) ({test?.votes ?? 0} votes) from mock or sandbox mode exist. Removing them
          recounts every nominee from live payments only. Live payments are never touched.
        </p>
        <form action={clearTestVotes} className="mt-4 flex gap-2">
          <fieldset disabled={disabled || !test?.n} className="flex gap-2">
            <input name="confirm" placeholder="Type CLEAR" className="field !w-40" autoComplete="off" />
            <button className="btn !bg-red-700 text-white">Remove test payments</button>
          </fieldset>
        </form>
      </section>
    </>
  );
}

function DateField({ name, label, value }: { name: string; label: string; value: Date | null }) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type="datetime-local" defaultValue={toDoualaInput(value)} className="field" />
    </div>
  );
}
