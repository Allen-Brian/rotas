'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { audit, login, logout, requireEditor } from '@/lib/admin-auth';
import { slugify } from '@/lib/awards';
import { query, queryOne, tx } from '@/lib/db';
import { fromDoualaInput } from '@/lib/format';
import { settlePayment } from '@/lib/payments';
import { clientIpHash, rateLimit } from '@/lib/security';

/* ── Session ───────────────────────────────────────────────────────── */

export async function loginAction(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  const ip = await clientIpHash();
  const [ipOk, emailOk] = await Promise.all([
    rateLimit('admin-login-ip', ip, 10, 900),
    rateLimit('admin-login-email', email || '-', 8, 900),
  ]);
  if (!ipOk || !emailOk) return { error: 'Too many attempts. Wait 15 minutes and try again.' };
  if (!email || !password) return { error: 'Enter your email and password.' };

  const user = await login(email, password);
  if (!user) return { error: 'Incorrect email or password.' };
  await audit(user, 'login', {});
  redirect('/admin');
}

export async function logoutAction() {
  await logout();
  redirect('/admin/login');
}

/* ── Helpers ───────────────────────────────────────────────────────── */

function back(path: string, kind: 'ok' | 'error', msg: string): never {
  // Only ever bounce back inside the admin (returnTo comes from a form field).
  if (!/^\/admin(\/|\?|$)/.test(path)) path = '/admin';
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || 'nominee';
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const taken = await queryOne('select 1 from nominees where slug = $1', [candidate]);
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Accept only real JPEG/PNG/WebP files (checked by content, not by name), max 2 MB. */
async function readImage(file: FormDataEntryValue | null): Promise<{ mime: string; bytes: Buffer } | null | 'invalid'> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 2 * 1024 * 1024) return 'invalid';
  const bytes = Buffer.from(await file.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp = bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  const mime = isJpeg ? 'image/jpeg' : isPng ? 'image/png' : isWebp ? 'image/webp' : null;
  return mime ? { mime, bytes } : 'invalid';
}

function refreshPublic() {
  revalidatePath('/', 'layout');
}

/* ── Nominations ───────────────────────────────────────────────────── */

export async function reviewNomination(form: FormData) {
  const admin = await requireEditor();
  const id = z.string().uuid().parse(form.get('id'));
  const decision = z.enum(['approve_new', 'link', 'duplicate', 'reject', 'reopen']).parse(form.get('decision'));
  const note = String(form.get('note') ?? '').trim().slice(0, 500) || null;
  const returnTo = String(form.get('returnTo') ?? '/admin/nominations');

  const nom = await queryOne<{ id: string; category_id: number; nominee_name: string; nominee_organisation: string | null; status: string }>(
    'select id, category_id, nominee_name, nominee_organisation, status from nominations where id = $1',
    [id],
  );
  if (!nom) back(returnTo, 'error', 'Nomination not found.');

  let nomineeId: string | null = null;
  let status: string;

  if (decision === 'approve_new') {
    // Reuse an existing nominee with the same name in the same category.
    const existing = await queryOne<{ id: string }>(
      'select id from nominees where category_id = $1 and lower(name) = lower($2)',
      [nom.category_id, nom.nominee_name],
    );
    nomineeId =
      existing?.id ??
      (await queryOne<{ id: string }>(
        `insert into nominees (category_id, slug, name, organisation) values ($1, $2, $3, $4) returning id`,
        [nom.category_id, await uniqueSlug(nom.nominee_name), nom.nominee_name, nom.nominee_organisation],
      ))!.id;
    status = 'approved';
  } else if (decision === 'link') {
    nomineeId = z.string().uuid().parse(form.get('nominee_id'));
    const ok = await queryOne('select 1 from nominees where id = $1 and category_id = $2', [nomineeId, nom.category_id]);
    if (!ok) back(returnTo, 'error', 'Pick a nominee from the same category.');
    status = 'approved';
  } else if (decision === 'reopen') {
    status = 'pending';
  } else {
    status = decision === 'duplicate' ? 'duplicate' : 'rejected';
  }

  await query(
    `update nominations set status = $2, nominee_id = $3, review_note = coalesce($4, review_note),
            reviewed_by = $5, reviewed_at = now() where id = $1`,
    [id, status, nomineeId, note, admin.email],
  );
  await audit(admin, `nomination.${decision}`, { id, nomineeId, note });
  refreshPublic();
  back(returnTo, 'ok', `Nomination marked ${status}.`);
}

/* ── Nominees ──────────────────────────────────────────────────────── */

const nomineeSchema = z.object({
  id: z.string().uuid().optional().or(z.literal('').transform(() => undefined)),
  category_id: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(160),
  organisation: z.string().trim().max(160),
  bio_en: z.string().trim().max(3000),
  bio_fr: z.string().trim().max(3000),
});

export async function saveNominee(form: FormData) {
  const admin = await requireEditor();
  const parsed = nomineeSchema.safeParse({
    id: form.get('id') ?? '',
    category_id: form.get('category_id'),
    name: form.get('name'),
    organisation: form.get('organisation') ?? '',
    bio_en: form.get('bio_en') ?? '',
    bio_fr: form.get('bio_fr') ?? '',
  });
  const self = form.get('id') ? `/admin/nominees/${form.get('id')}` : '/admin/nominees';
  if (!parsed.success) back(self, 'error', 'Check the category and name (2-160 characters).');
  const d = parsed.data;

  const image = await readImage(form.get('photo'));
  if (image === 'invalid') back(self, 'error', 'Photo must be a JPEG, PNG or WebP under 2 MB.');

  const id = await tx(async (c) => {
    let imageId: string | null = null;
    if (image) {
      imageId = (await c.query<{ id: string }>(
        'insert into images (mime, bytes, size) values ($1, $2, $3) returning id',
        [image.mime, image.bytes, image.bytes.length],
      )).rows[0]!.id;
    }

    if (d.id) {
      const cur = (await c.query<{ category_id: number; vote_count: string; image_id: string | null }>(
        'select category_id, vote_count, image_id from nominees where id = $1 for update',
        [d.id],
      )).rows[0];
      if (!cur) throw new Error('not found');
      if (cur.category_id !== d.category_id && Number(cur.vote_count) > 0) {
        throw new Error('category-locked');
      }
      await c.query(
        `update nominees set category_id = $2, name = $3, organisation = nullif($4, ''), bio_en = nullif($5, ''),
                bio_fr = nullif($6, ''), image_id = coalesce($7, image_id), updated_at = now() where id = $1`,
        [d.id, d.category_id, d.name, d.organisation, d.bio_en, d.bio_fr, imageId],
      );
      if (imageId && cur.image_id) await c.query('delete from images where id = $1', [cur.image_id]);
      return d.id;
    }
    return (await c.query<{ id: string }>(
      `insert into nominees (category_id, slug, name, organisation, bio_en, bio_fr, image_id)
       values ($1, $2, $3, nullif($4, ''), nullif($5, ''), nullif($6, ''), $7) returning id`,
      [d.category_id, await uniqueSlug(d.name), d.name, d.organisation, d.bio_en, d.bio_fr, imageId],
    )).rows[0]!.id;
  }).catch((err: Error) => {
    if (err.message === 'category-locked') back(self, 'error', 'This nominee already has votes, so the category cannot change.');
    throw err;
  });

  await audit(admin, d.id ? 'nominee.update' : 'nominee.create', { id, name: d.name, photo: !!image });
  refreshPublic();
  back(`/admin/nominees/${id}`, 'ok', 'Nominee saved.');
}

export async function setNomineeActive(form: FormData) {
  const admin = await requireEditor();
  const id = z.string().uuid().parse(form.get('id'));
  const active = form.get('active') === 'true';
  await query('update nominees set active = $2, updated_at = now() where id = $1', [id, active]);
  await audit(admin, active ? 'nominee.show' : 'nominee.hide', { id });
  refreshPublic();
  back(`/admin/nominees/${id}`, 'ok', active ? 'Nominee is visible on the ballot.' : 'Nominee hidden from the ballot.');
}

export async function removePhoto(form: FormData) {
  const admin = await requireEditor();
  const id = z.string().uuid().parse(form.get('id'));
  const row = await queryOne<{ image_id: string | null }>('select image_id from nominees where id = $1', [id]);
  if (row?.image_id) {
    await query('update nominees set image_id = null where id = $1', [id]);
    await query('delete from images where id = $1', [row.image_id]);
  }
  await audit(admin, 'nominee.photo.remove', { id });
  refreshPublic();
  back(`/admin/nominees/${id}`, 'ok', 'Photo removed.');
}

/* ── Payments ──────────────────────────────────────────────────────── */

export async function recheckPayment(form: FormData) {
  const admin = await requireEditor();
  const id = z.string().uuid().parse(form.get('id'));
  const returnTo = String(form.get('returnTo') ?? '/admin/payments');
  const p = await settlePayment(id);
  await audit(admin, 'payment.recheck', { id, status: p?.status });
  refreshPublic();
  back(returnTo, 'ok', `Payment is ${p?.status ?? 'unknown'}.`);
}

/* ── Settings ──────────────────────────────────────────────────────── */

export async function saveSettings(form: FormData) {
  const admin = await requireEditor();
  const dt = (k: string) => fromDoualaInput(String(form.get(k) ?? ''));
  const price = Number(form.get('vote_price_xaf'));
  const max = Number(form.get('max_votes_per_payment'));
  if (!Number.isInteger(price) || price < 1) back('/admin/settings', 'error', 'Vote price must be a whole number above 0.');
  if (!Number.isInteger(max) || max < 1 || max > 100000) back('/admin/settings', 'error', 'Max votes per payment must be between 1 and 100,000.');

  const values = {
    nominations_open_at: dt('nominations_open_at'),
    nominations_close_at: dt('nominations_close_at'),
    voting_open_at: dt('voting_open_at'),
    voting_close_at: dt('voting_close_at'),
    ceremony_at: dt('ceremony_at'),
  };
  if (values.nominations_open_at && values.nominations_close_at && values.nominations_open_at >= values.nominations_close_at) {
    back('/admin/settings', 'error', 'Nominations must close after they open.');
  }
  if (values.voting_open_at && values.voting_close_at && values.voting_open_at >= values.voting_close_at) {
    back('/admin/settings', 'error', 'Voting must close after it opens.');
  }

  await query(
    `update settings set event_name = $1, nominations_open_at = $2, nominations_close_at = $3,
            voting_open_at = $4, voting_close_at = $5, ceremony_at = $6, ceremony_venue = nullif($7, ''),
            vote_price_xaf = $8, max_votes_per_payment = $9, show_counts = $10, updated_at = now()
      where id`,
    [
      String(form.get('event_name') ?? '').trim().slice(0, 120) || 'ROTAS Excellence Awards 2026',
      values.nominations_open_at,
      values.nominations_close_at,
      values.voting_open_at,
      values.voting_close_at,
      values.ceremony_at,
      String(form.get('ceremony_venue') ?? '').trim().slice(0, 160),
      price,
      max,
      form.get('show_counts') === 'on',
    ],
  );
  await audit(admin, 'settings.update', { ...values, price, max, show_counts: form.get('show_counts') === 'on' });
  refreshPublic();
  back('/admin/settings', 'ok', 'Settings saved.');
}

/**
 * Remove every non-live (mock / sandbox) payment and recount all nominees
 * from the remaining successful payments. Run once before launch so test
 * votes never reach the public tally.
 */
export async function clearTestVotes(form: FormData) {
  const admin = await requireEditor();
  if (String(form.get('confirm') ?? '') !== 'CLEAR') back('/admin/settings', 'error', 'Type CLEAR to confirm.');
  const removed = await tx(async (c) => {
    const del = await c.query(`delete from payments where mode <> 'live'`);
    await c.query('delete from dev_mock_requests');
    await c.query(
      `update nominees n set vote_count = coalesce(
         (select sum(p.votes) from payments p where p.nominee_id = n.id and p.status = 'successful'), 0)`,
    );
    return del.rowCount ?? 0;
  });
  await audit(admin, 'votes.clear_test', { removed });
  refreshPublic();
  back('/admin/settings', 'ok', `Removed ${removed} test payment(s) and recounted all nominees.`);
}
