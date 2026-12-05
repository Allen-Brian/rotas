# ROTAS Excellence Awards 2026 — Nomination & Voting Platform

Built by DIRA Group for the ROTAS Foundation. Bilingual (English / Français).

- **Public nominations** for the 30 official categories, reviewed by the committee before anything reaches the ballot.
- **Paid public voting**: 100 FCFA per vote via MTN MoMo / Orange Money (Tranzak hosted checkout). No per-person limit — one supporter can buy any number of votes, in as many payments as they like. Phone number required, name optional.
- **Live leaderboard** with vote counts and percentages (can be hidden from Settings).
- **Admin panel**: review nominations, manage nominees and photos, payments ledger with re-check, CSV exports, printable sealed-results sheet, calendar and price settings, audit log.

Stack: Next.js 16 (App Router, Server Actions) · PostgreSQL · Tailwind CSS 4 · Zod 4 · Tranzak. One stateful dependency: the database (photos are stored in it too).

Payment logic is ported from the SHESA platform (`shesa-web-and-admin`: `supabase/functions/_shared/tranzak-client.ts`, `tranzak-config.ts`, `apps/web/src/app/tranzak/webhook/route.ts`). The nomination flow follows SHESA's awards module (`apps/web/src/lib/awards.ts`), with SHESA's one-ballot-per-device rule removed in favour of paid, unlimited votes.

---

## Run locally

Requires Node 20+ and PostgreSQL 14+.

```powershell
npm install
copy .env.example .env.local     # fill DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:migrate               # tables + 30 categories + your admin (safe to re-run)
npm run dev                      # http://localhost:3010
```

With no Tranzak keys, payments use a local simulated phone (`/dev/mock-checkout`) that mimics Tranzak's sandbox test numbers: `674000000` / `690000000` fail, `674000001` stays in progress, `674000002` needs the web checkout, any other number waits for Approve. No money moves. In production, no keys means voting shows "not switched on yet".

The DIRA dev machine runs a private Postgres cluster for this project on port 5433 (`.local/pgdata`, not committed). To start it after a reboot:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D ".local\pgdata" -o "-p 5433" -l ".local\pg.log" start
```

---

## How a vote is counted (and why it can't be faked)

1. The voter picks a nominee and a number of votes. The **server** computes `votes × price` from Settings; the browser never sends an amount.
2. A `payments` row is written (`initiated`) with a one-time client token (a double-tap is dropped), then Tranzak sends a Mobile Money prompt straight to the voter's phone (`create-mobile-wallet-charge`), with the reference as `mchTransactionRef` (Tranzak rejects duplicates for 30 days). Only if Tranzak explicitly refuses the push does it fall back to the hosted web checkout.
3. The voter approves with their PIN while `/{lang}/payment/{reference}` waits and polls.
4. Settlement **always re-reads the transaction from Tranzak's authenticated API**. Tranzak's notification is unsigned, so it never decides anything; it only prompts a re-read of that specific request id.
5. Votes are added only if Tranzak says `SUCCESSFUL` **and** the reference, currency and amount match. Otherwise the row becomes `mismatch` and is flagged for review.
6. The status change and the vote increment happen in one transaction guarded by `status in ('initiated','pending')`, so the return page, the poller, the webhook and the reconciler can all fire at once and the votes are still added exactly once. (Tested: 20 simultaneous settlement calls produced one increment.)
7. A Netlify scheduled function re-checks unfinished payments every 5 minutes (voters who closed the tab, lost webhooks). Payments with no confirmation after 24 h become `expired`.
8. The dashboard re-derives every nominee's tally from the payment ledger and shows a red alert if the displayed count ever differs. The Results page and CSV are computed from the ledger, not from the cached counter.

## Security summary

| Area | Measure |
|---|---|
| Price tampering | Amount computed server-side; DB constraint `amount = votes × unit_price` |
| Forged payment notifications | Webhook ignores posted status; re-reads from Tranzak API with bearer token; `authKey` checked in constant time |
| Wrong keys | Mode comes from the key prefix (`SAND_` → sandbox API, `PROD_` → live API); base URL not configurable; no keys in production = voting off, never a fake checkout |
| Double submit | One-time client token per attempt, unique in the DB |
| Open redirect | Return URLs built from the site origin only; checkout links accepted only if https |
| Abuse / bots | Postgres-backed rate limits (payment attempts per IP and per phone, nominations per IP, admin logins per IP and email); honeypot on the nomination form |
| Admin auth | scrypt password hashes; random session token, only its SHA-256 stored; httpOnly + SameSite=Strict + Secure cookie; 8 h expiry; `admin` vs read-only `viewer` roles; every change audit-logged |
| CSRF | Next.js Server Actions check Origin; admin cookie is SameSite=Strict |
| Uploads | JPEG/PNG/WebP verified by file signature, 2 MB cap, served with `nosniff` and a locked-down CSP |
| CSV exports | Formula-injection safe (`=`, `+`, `-`, `@` prefixed) |
| Headers | CSP, HSTS, X-Frame-Options DENY, nosniff, strict Referrer-Policy; admin is `no-store` + `noindex` |
| Privacy | IPs never stored, only salted hashes; voter phones are masked on public pages |
| SQL injection | Parameterised queries only |

---

## Deployment (Netlify)

The backend is the Next.js app itself, which Netlify runs as functions. Only the database is a separate piece.

1. Push this folder to GitHub, then in Netlify: **Add new project → Import from Git**. If the repo holds more than this app, set **Base directory** to `rotas-awards`. `netlify.toml` already sets the build (`db:migrate`, which only runs when `DATABASE_URL` is set, then `build`), Node 22 and the 5-minute payment re-check.
2. **Database**, pick one:
   - **Netlify Database** (plain Postgres): created automatically on the first deploy (the `@netlify/database` package is installed); if not, **Data & Storage → Database → Create**. Netlify applies `netlify/database/migrations` itself just before publishing, and the admin account is created the first time you sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. The Free plan allows 48 compute-hours a month and the database sleeps after 5 idle minutes: plenty for nominations, too little for a month of voting (use a paid plan or Neon then).
   - **Neon** (free, Frankfurt / AWS eu-central-1): copy the **pooled** connection string into `DATABASE_URL`.
3. **Environment variables** (Project configuration → Environment variables): `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ chars). See `.env.example` for the optional ones.
4. Deploy. Nominations: `https://<site>/en/nominate` and `/fr/nominate`. Admin: `https://<site>/admin`.

### Switching payments on

- Sandbox: set `TRANZAK_APP_ID` + `TRANZAK_APP_KEY` from the Tranzak sandbox app (key starts `SAND_`), redeploy, test with the sandbox numbers above.
- Live: replace both with the production app's values (key starts `PROD_`), redeploy, then Admin → Settings → **Remove test payments**.
- In the Tranzak business portal, enable payer fees, or set `TRANZAK_PAYER_FEE_PERCENT=0`. Do not add a dashboard webhook: every payment sends its own callback URL. (If you do add one with an auth key, put the same key in `TRANZAK_WEBHOOK_AUTH_KEY`.)

### Go-live checklist

- [ ] Sandbox on the deployed site: one approved, one failed (`674000000`) payment.
- [ ] Settings: nomination, voting and ceremony dates (Douala time), price, public counts on/off.
- [ ] `PROD_` keys in, redeploy, one real 100 FCFA vote, then **Remove test payments**.
- [ ] Every ballot nominee has a photo and a short bio in EN + FR.
- [ ] After voting closes: Results → Print, sign, seal; export the Results and Payments CSVs.
- [ ] Database backup before launch and right after close.
