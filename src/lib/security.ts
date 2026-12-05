import 'server-only';

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { headers } from 'next/headers';

import { queryOne } from './db';

/**
 * The visitor's IP, salted and hashed. Used only as a rate-limit key, so
 * the database never becomes a log of who visited from where.
 *
 * Netlify sets `x-nf-client-connection-ip` itself and a client cannot
 * spoof it; `x-forwarded-for` is the fallback for local dev and other hosts.
 */
export async function clientIpHash(): Promise<string> {
  const h = await headers();
  const ip =
    h.get('x-nf-client-connection-ip') ??
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    h.get('x-real-ip') ??
    'unknown';
  return createHash('sha256').update(`${await ipSalt()}:${ip}`).digest('hex');
}

let salt: string | null = null;
/** Generated once by the migration (app_secrets), so there is nothing to configure. */
async function ipSalt(): Promise<string> {
  if (salt) return salt;
  const row = await queryOne<{ value: string }>("select value from app_secrets where key = 'ip_hash_salt'");
  salt = process.env.IP_HASH_SALT || row?.value || 'unsalted';
  return salt;
}

/**
 * Fixed-window rate limit backed by Postgres, so it holds across every
 * serverless instance. Returns true while the caller is under `limit`.
 */
export async function rateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const row = await queryOne<{ hits: number }>(
    `insert into rate_limits (bucket, key, window_start, hits)
     values ($1, $2, date_bin(make_interval(secs => $3), now(), timestamptz '2000-01-01'), 1)
     on conflict (bucket, key, window_start) do update set hits = rate_limits.hits + 1
     returning hits`,
    [bucket, key, windowSeconds],
  );
  return (row?.hits ?? 0) <= limit;
}

/** Constant-time string comparison (length difference returns early). */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length || ab.length === 0) return false;
  return timingSafeEqual(ab, bb);
}

/** Human-friendly unambiguous reference, e.g. RV-7K3Q9PXA. No 0/O/1/I. */
export function makeReference(prefix: string, length = 8): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[bytes[i]! % alphabet.length];
  return `${prefix}-${out}`;
}
