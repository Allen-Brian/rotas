import 'server-only';

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { query, queryOne } from './db';

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem?: number },
) => Promise<Buffer>;

const COOKIE = 'rotas_admin';
const SESSION_HOURS = 8;

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'viewer';
}

/** Verify "scrypt$N$r$p$salt$hash" (format written by scripts/create-admin.mjs). */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, salt, hash] = stored.split('$');
  if (algo !== 'scrypt' || !n || !r || !p || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** A fixed dummy hash, so a login for an unknown email costs the same time as a real one. */
const DUMMY_HASH =
  'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export async function login(email: string, password: string): Promise<AdminUser | null> {
  const user = await queryOne<AdminUser & { password_hash: string; active: boolean }>(
    'select id, email, name, role, password_hash, active from admin_users where email = lower($1)',
    [email.trim()],
  );
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !user.active || !ok) return null;

  // The cookie carries a random token; only its hash is stored, so a
  // database leak does not hand out live sessions.
  const token = randomBytes(32).toString('base64url');
  await query(
    `insert into admin_sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(hours => $3))`,
    [sha256(token), user.id, SESSION_HOURS],
  );
  await query('update admin_users set last_login_at = now() where id = $1', [user.id]);
  await query(`delete from admin_sessions where expires_at < now()`);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_HOURS * 3600,
  });
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query('delete from admin_sessions where token_hash = $1', [sha256(token)]);
  jar.delete(COOKIE);
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return queryOne<AdminUser>(
    `select u.id, u.email, u.name, u.role from admin_sessions s
       join admin_users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and u.active`,
    [sha256(token)],
  );
}

/** Any signed-in admin (viewers included). Redirects to login otherwise. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin();
  if (!user) redirect('/admin/login');
  return user;
}

/** Only role=admin may change data. */
export async function requireEditor(): Promise<AdminUser> {
  const user = await requireAdmin();
  if (user.role !== 'admin') throw new Error('Your account is read-only.');
  return user;
}

export async function audit(actor: AdminUser, action: string, detail: Record<string, unknown>): Promise<void> {
  await query('insert into admin_audit (actor, action, detail) values ($1, $2, $3)', [
    actor.email,
    action,
    JSON.stringify(detail),
  ]);
}

function sha256(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}
