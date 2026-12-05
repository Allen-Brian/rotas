-- ROTAS Excellence Awards - database schema.
-- Idempotent: safe to run on every deploy (`npm run db:migrate`).
-- Postgres 14+ (uses date_bin and gen_random_uuid).

create extension if not exists pgcrypto;

-- ── Event settings (single row) ─────────────────────────────────────────
create table if not exists settings (
  id                      boolean primary key default true check (id),
  event_name              text        not null default 'ROTAS Excellence Awards 2026',
  nominations_open_at     timestamptz,
  nominations_close_at    timestamptz,
  voting_open_at          timestamptz,
  voting_close_at         timestamptz,
  ceremony_at             timestamptz,
  ceremony_venue          text,
  vote_price_xaf          integer     not null default 100  check (vote_price_xaf > 0),
  max_votes_per_payment   integer     not null default 5000 check (max_votes_per_payment between 1 and 100000),
  show_counts             boolean     not null default true,
  updated_at              timestamptz not null default now()
);

-- ── Award categories ────────────────────────────────────────────────────
create table if not exists categories (
  id          serial primary key,
  slug        text    not null unique,
  group_key   text    not null check (group_key in ('education', 'social')),
  label_en    text    not null,   -- "Best Primary School"
  label_fr    text    not null,
  award_en    text    not null,   -- "ROTAS Golden School Award - Primary"
  award_fr    text    not null,
  sort_order  integer not null default 0,
  is_grand    boolean not null default false,
  active      boolean not null default true
);

-- ── Uploaded images (nominee photos) ────────────────────────────────────
-- Kept in Postgres so the app has a single stateful dependency.
create table if not exists images (
  id          uuid primary key default gen_random_uuid(),
  mime        text    not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes       bytea   not null,
  size        integer not null check (size > 0 and size <= 2097152),
  created_at  timestamptz not null default now()
);

-- ── Nominees (the ballot) ───────────────────────────────────────────────
create table if not exists nominees (
  id            uuid primary key default gen_random_uuid(),
  category_id   integer not null references categories(id),
  slug          text    not null unique,
  name          text    not null check (length(name) between 2 and 160),
  organisation  text,
  bio_en        text,
  bio_fr        text,
  image_id      uuid references images(id) on delete set null,
  active        boolean not null default true,
  -- Cached tally. Only ever changed inside the settlement transaction, in
  -- the same statement batch that marks a payment successful. The admin
  -- dashboard re-derives it from `payments` as an integrity check.
  vote_count    bigint  not null default 0 check (vote_count >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists nominees_category_idx on nominees (category_id) where active;

-- ── Public nominations (reviewed by the committee) ──────────────────────
create table if not exists nominations (
  id                    uuid primary key default gen_random_uuid(),
  reference             text not null unique,
  category_id           integer not null references categories(id),
  nominee_name          text not null check (length(nominee_name) between 2 and 160),
  nominee_organisation  text,
  nominee_phone         text,
  nominee_email         text,
  reason                text not null check (length(reason) between 20 and 2000),
  nominator_name        text not null check (length(nominator_name) between 2 and 160),
  nominator_phone       text not null,
  nominator_email       text,
  lang                  text not null default 'en' check (lang in ('en', 'fr')),
  ip_hash               text,
  status                text not null default 'pending'
                        check (status in ('pending', 'approved', 'rejected', 'duplicate')),
  nominee_id            uuid references nominees(id) on delete set null,
  review_note           text,
  reviewed_by           text,
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now()
);
create index if not exists nominations_status_idx on nominations (status, created_at desc);

-- ── Vote payments: the ledger ───────────────────────────────────────────
-- One row per checkout. Votes exist only as successful rows here.
create table if not exists payments (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null unique,            -- shown to the voter, e.g. RV-7K3Q9PXA
  nominee_id       uuid not null references nominees(id),
  votes            integer not null check (votes > 0),
  unit_price       integer not null check (unit_price > 0),
  amount           integer not null,
  currency         text    not null default 'XAF',
  voter_name       text,
  voter_phone      text    not null,
  lang             text    not null default 'en' check (lang in ('en', 'fr')),
  mode             text    not null check (mode in ('mock', 'sandbox', 'live')),
  status           text    not null default 'initiated'
                   check (status in ('initiated', 'pending', 'successful', 'failed',
                                     'cancelled', 'expired', 'mismatch')),
  provider_ref     text unique,                      -- Tranzak requestId
  provider_status  text,
  provider_method  text,
  provider_txn_id  text,
  failure_reason   text,
  ip_hash          text,
  check_count      integer not null default 0,
  last_checked_at  timestamptz,
  settled_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint payments_amount_matches check (amount = votes * unit_price)
);
create index if not exists payments_status_idx  on payments (status, created_at);
create index if not exists payments_nominee_idx on payments (nominee_id) where status = 'successful';
create index if not exists payments_phone_idx   on payments (voter_phone);

-- ── Fixed-window rate limits ────────────────────────────────────────────
create table if not exists rate_limits (
  bucket        text        not null,
  key           text        not null,
  window_start  timestamptz not null,
  hits          integer     not null default 0,
  primary key (bucket, key, window_start)
);

-- ── Admin users, sessions, audit ────────────────────────────────────────
create table if not exists admin_users (
  id             uuid primary key default gen_random_uuid(),
  email          text not null unique,
  name           text not null,
  password_hash  text not null,          -- scrypt$N$r$p$salt$hash
  role           text not null default 'admin' check (role in ('admin', 'viewer')),
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  last_login_at  timestamptz
);

create table if not exists admin_sessions (
  token_hash  text primary key,          -- sha256 of the cookie value; the cookie itself is never stored
  user_id     uuid not null references admin_users(id) on delete cascade,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

create table if not exists admin_audit (
  id          bigserial primary key,
  actor       text not null,
  action      text not null,
  detail      jsonb,
  created_at  timestamptz not null default now()
);

-- ── Local-only fake gateway (TRANZAK_MODE=mock, refused in production) ──
create table if not exists dev_mock_requests (
  request_id  text primary key,
  payment_id  uuid not null,
  amount      integer not null,
  currency    text not null,
  status      text not null default 'PENDING',
  created_at  timestamptz not null default now()
);

insert into settings (id) values (true) on conflict (id) do nothing;

-- ── v2 ──────────────────────────────────────────────────────────────────
-- Secrets the app generates for itself on first migrate, so nobody has to
-- invent and paste them into Netlify (IP hash salt, etc.).
create table if not exists app_secrets (
  key         text primary key,
  value       text not null,
  created_at  timestamptz not null default now()
);
insert into app_secrets (key, value)
values ('ip_hash_salt', encode(gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

-- Where the voter can finish the payment if Tranzak needs a redirect
-- (PAYER_REDIRECT_REQUIRED, or the web-checkout fallback).
alter table payments add column if not exists checkout_url text;
-- One random token per rendered vote form: a double-click or a resubmitted
-- form returns the same payment instead of opening a second charge.
alter table payments add column if not exists client_token text;
create unique index if not exists payments_client_token_key on payments (client_token) where client_token is not null;
-- How the charge was opened: 'push' (USSD prompt on the phone) or 'web' (hosted checkout).
alter table payments add column if not exists channel text;
-- Mock references are our text references (RV-…), not UUIDs.
alter table dev_mock_requests alter column payment_id type text;
