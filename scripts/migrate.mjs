// Applies the SQL in netlify/database/migrations (all files idempotent),
// then creates/updates the admin from ADMIN_EMAIL + ADMIN_PASSWORD.
//
// When it runs:
//  - Locally: `npm run db:migrate` against DATABASE_URL in .env.local.
//  - Netlify + Neon: on every build (netlify.toml), against DATABASE_URL.
//  - Netlify Database: NOT needed. Netlify applies netlify/database/migrations
//    itself just before each deploy is published, and the admin account is
//    created on first sign-in from the same two env vars (src/lib/admin-auth.ts).
//    So with no DATABASE_URL this script just says so and exits cleanly.
import { randomBytes, scryptSync } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  console.log('migrate: no DATABASE_URL, skipping (Netlify Database applies netlify/database/migrations on publish).');
  process.exit(0);
}

const dir = new URL('../netlify/database/migrations/', import.meta.url);
const files = (await readdir(dir)).filter((f) => /^\d+_[a-z0-9_-]+\.sql$/.test(f)).sort();

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  for (const file of files) {
    const sql = await readFile(new URL(file, dir), 'utf8');
    await client.query('begin');
    await client.query(sql);
    await client.query('commit');
    console.log(`applied ${file}`);
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
    const existing = await client.query('select password_hash from admin_users where email = $1', [email]);
    const unchanged = existing.rows[0] && verify(password, existing.rows[0].password_hash);
    if (!unchanged) {
      await client.query(
        `insert into admin_users (email, name, password_hash, role) values ($1, $2, $3, 'admin')
         on conflict (email) do update set password_hash = excluded.password_hash, active = true, role = 'admin'`,
        [email, process.env.ADMIN_NAME?.trim() || 'ROTAS Admin', hash(password)],
      );
      // A new password signs that account out everywhere.
      await client.query('delete from admin_sessions where user_id = (select id from admin_users where email = $1)', [email]);
      console.log(`admin ${email} ${existing.rows[0] ? 'password updated' : 'created'}`);
    }
  }

  const { rows } = await client.query(
    'select (select count(*) from categories)::int as categories, (select count(*) from admin_users where active)::int as admins',
  );
  console.log(`categories: ${rows[0].categories}, admins: ${rows[0].admins}`);
  if (rows[0].admins === 0) console.warn('No admin account yet: set ADMIN_EMAIL and ADMIN_PASSWORD.');
} catch (err) {
  await client.query('rollback').catch(() => {});
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}

// Same format as src/lib/admin-auth.ts and scripts/create-admin.mjs.
function hash(pw) {
  const salt = randomBytes(16);
  const h = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${h.toString('base64')}`;
}
function verify(pw, stored) {
  const [, n, r, p, salt, h] = stored.split('$');
  const expected = Buffer.from(h, 'base64');
  const actual = scryptSync(pw, Buffer.from(salt, 'base64'), expected.length, { N: +n, r: +r, p: +p });
  return actual.equals(expected);
}
