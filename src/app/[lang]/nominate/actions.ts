'use server';

import { z } from 'zod';

import { getSettings, windowState } from '@/lib/awards';
import { queryOne } from '@/lib/db';
import { getDict, isLang } from '@/lib/i18n';
import { normalizeCameroonMobile } from '@/lib/phone';
import { clientIpHash, makeReference, rateLimit } from '@/lib/security';

export type NominateState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; fields?: Record<string, string>; values: Record<string, string>; n: number }
  | { status: 'ok'; reference: string };

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === '' ? null : v));

const schema = z.object({
  lang: z.enum(['en', 'fr']),
  category_id: z.coerce.number().int().positive(),
  nominee_name: z.string().trim().min(2).max(160),
  nominee_organisation: optionalText(160),
  nominee_phone: optionalText(40),
  nominee_email: optionalText(200),
  reason: z.string().trim().min(20).max(2000),
  nominator_name: z.string().trim().min(2).max(160),
  nominator_phone: z.string().trim().max(40),
  nominator_email: optionalText(200),
  website: z.string().max(0), // honeypot: real people never see or fill it
});

export async function submitNomination(_prev: NominateState, form: FormData): Promise<NominateState> {
  const langRaw = String(form.get('lang') ?? 'en');
  const t = getDict(isLang(langRaw) ? langRaw : 'en').nominate.errors;

  const values: Record<string, string> = {};
  for (const [k, v] of form) if (typeof v === 'string' && k !== 'website') values[k] = v;
  const n = Date.now();
  const fail = (o: { message?: string; fields?: Record<string, string> }): NominateState => ({ status: 'error', values, n, ...o });

  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    // A filled honeypot is a bot: pretend success, store nothing.
    if (parsed.error.issues.some((i) => i.path[0] === 'website')) {
      return { status: 'ok', reference: makeReference('NOM', 6) };
    }
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0]);
      fields[k] ??=
        k === 'category_id' ? t.category
        : k === 'nominee_name' ? t.nomineeName
        : k === 'reason' ? t.reason
        : k === 'nominator_name' ? t.yourName
        : k.endsWith('email') ? t.email
        : t.generic;
    }
    return fail({ fields });
  }
  const d = parsed.data;

  const fields: Record<string, string> = {};
  const nominatorPhone = normalizeCameroonMobile(d.nominator_phone);
  if (!nominatorPhone) fields.nominator_phone = t.phone;
  const nomineePhone = d.nominee_phone ? normalizeCameroonMobile(d.nominee_phone) : null;
  if (d.nominee_phone && !nomineePhone) fields.nominee_phone = t.phone;
  const email = z.string().email();
  if (d.nominee_email && !email.safeParse(d.nominee_email).success) fields.nominee_email = t.email;
  if (d.nominator_email && !email.safeParse(d.nominator_email).success) fields.nominator_email = t.email;
  if (Object.keys(fields).length) return fail({ fields });

  const settings = await getSettings();
  if (windowState(settings.nominations_open_at, settings.nominations_close_at) !== 'open') {
    return fail({ message: t.closed });
  }

  const ip = await clientIpHash();
  if (!(await rateLimit('nominate', ip, 40, 3600))) {
    return fail({ message: t.throttled });
  }

  try {
    // Same person nominating the same name in the same category twice:
    // return the original reference instead of creating a duplicate.
    const existing = await queryOne<{ reference: string }>(
      `select reference from nominations
        where category_id = $1 and lower(nominee_name) = lower($2) and nominator_phone = $3`,
      [d.category_id, d.nominee_name, nominatorPhone],
    );
    if (existing) return { status: 'ok', reference: existing.reference };

    const row = await queryOne<{ reference: string }>(
      `insert into nominations (reference, category_id, nominee_name, nominee_organisation, nominee_phone,
                                nominee_email, reason, nominator_name, nominator_phone, nominator_email, lang, ip_hash)
       select $1, c.id, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
         from categories c where c.id = $2 and c.active
       returning reference`,
      [
        makeReference('NOM', 6),
        d.category_id,
        d.nominee_name,
        d.nominee_organisation,
        nomineePhone,
        d.nominee_email,
        d.reason,
        d.nominator_name,
        nominatorPhone,
        d.nominator_email,
        d.lang,
        ip,
      ],
    );
    if (!row) return fail({ fields: { category_id: t.category } });
    return { status: 'ok', reference: row.reference };
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', at: 'submitNomination', error: String(err) }));
    return fail({ message: t.generic });
  }
}
