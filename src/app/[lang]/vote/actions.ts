'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getSettings, windowState } from '@/lib/awards';
import { queryOne } from '@/lib/db';
import { fill, getDict, isLang } from '@/lib/i18n';
import { startVotePayment } from '@/lib/payments';
import { normalizeCameroonMobile } from '@/lib/phone';
import { clientIpHash, rateLimit } from '@/lib/security';

export type BuyState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; fields?: Record<string, string>; values: Record<string, string>; n: number };

const schema = z.object({
  lang: z.enum(['en', 'fr']),
  nominee_id: z.string().uuid(),
  votes: z.coerce.number().int(),
  phone: z.string().trim().max(40),
  name: z.string().trim().max(120).optional().default(''),
  token: z.string().regex(/^[0-9a-f-]{36}$/).optional(),
});

/**
 * Start a paid vote. The browser says which nominee and how many votes;
 * the price comes from settings and the total is computed on the server.
 * There is no per-person cap: one voter may buy as many votes as they
 * like, in as many payments as they like.
 */
export async function buyVotes(_prev: BuyState, form: FormData): Promise<BuyState> {
  const langRaw = String(form.get('lang') ?? 'en');
  const lang = isLang(langRaw) ? langRaw : 'en';
  const t = getDict(lang).ballot.errors;
  const values: Record<string, string> = {};
  for (const [k, v] of form) if (typeof v === 'string') values[k] = v;
  const fail = (o: { message?: string; fields?: Record<string, string> }): BuyState => ({
    status: 'error',
    values,
    n: Date.now(),
    ...o,
  });

  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail({ message: t.generic });
  const d = parsed.data;

  const settings = await getSettings();
  const fields: Record<string, string> = {};
  if (d.votes < 1 || d.votes > settings.max_votes_per_payment) {
    fields.votes = fill(t.votes, { max: settings.max_votes_per_payment });
  }
  const phone = normalizeCameroonMobile(d.phone);
  if (!phone) fields.phone = t.phone;
  if (Object.keys(fields).length) return fail({ fields });

  if (windowState(settings.voting_open_at, settings.voting_close_at) !== 'open') {
    return fail({ message: t.closed });
  }

  // Limits on *attempts*, not on votes: they stop scripts from opening
  // thousands of gateway requests, while a real supporter can still pay
  // again and again.
  const ip = await clientIpHash();
  const [ipOk, phoneOk] = await Promise.all([
    rateLimit('pay-ip', ip, 30, 600),
    rateLimit('pay-phone', phone!, 12, 600),
  ]);
  if (!ipOk || !phoneOk) return fail({ message: t.throttled });

  const nominee = await queryOne<{ id: string; name: string }>(
    `select n.id, n.name from nominees n join categories c on c.id = n.category_id
      where n.id = $1 and n.active and c.active`,
    [d.nominee_id],
  );
  if (!nominee) return fail({ message: t.generic });

  const result = await startVotePayment({
    nomineeId: nominee.id,
    nomineeName: nominee.name,
    votes: d.votes,
    unitPrice: settings.vote_price_xaf,
    voterName: d.name || null,
    voterPhone: phone!,
    lang,
    ipHash: ip,
    clientToken: d.token ?? null,
  });
  if (!result.ok) {
    return fail({ message: result.reason === 'gateway' ? t.gateway : result.reason === 'not-configured' ? t.notConfigured : t.generic });
  }

  // Phone prompt: the payment page tells the voter to approve on their phone.
  // Web fallback: go straight to Tranzak's checkout.
  const p = await queryOne<{ channel: string | null; checkout_url: string | null }>(
    'select channel, checkout_url from payments where reference = $1',
    [result.reference],
  );
  if (p?.channel === 'web' && p.checkout_url?.startsWith('https://')) redirect(p.checkout_url);
  redirect(`/${lang}/payment/${result.reference}`);
}
