// Create or reset an admin account.
// Usage: npm run admin:create -- <email> "<Full Name>" [admin|viewer]
// The password is read from the ADMIN_PASSWORD environment variable, or
// generated and printed once if that is not set. Stored as scrypt.
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

const [email, name, role = 'admin'] = process.argv.slice(2);
if (!email || !name || !['admin', 'viewer'].includes(role)) {
  console.error('Usage: npm run admin:create -- <email> "<Full Name>" [admin|viewer]');
  process.exit(1);
}

const generated = !process.env.ADMIN_PASSWORD;
const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString('base64url');
if (password.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

// Parameters must match src/lib/admin-auth.ts
const N = 16384, r = 8, p = 1;
const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64, { N, r, p });
const stored = `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${hash.toString('base64')}`;

const client = new pg.Client({ connectionString: process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL });
await client.connect();
await client.query(
  `insert into admin_users (email, name, password_hash, role)
   values (lower($1), $2, $3, $4)
   on conflict (email) do update set name = excluded.name, password_hash = excluded.password_hash,
                                    role = excluded.role, active = true`,
  [email, name, stored, role],
);
// A password reset signs the account out everywhere.
await client.query(
  'delete from admin_sessions where user_id = (select id from admin_users where email = lower($1))',
  [email],
);
await client.end();

console.log(`Admin ${email} (${role}) saved.`);
if (generated) console.log(`Generated password (shown once): ${password}`);
