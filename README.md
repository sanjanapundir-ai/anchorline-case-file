# The Case File: Anchorline Capital paper-trading pilot

Every trade is a court case. A news item is the evidence. One AI argues **for** buying, a separate AI argues **against**, and a **judge made of plain code** decides. Each case is filed in an append-only ledger, so anyone can reopen it later and see why.

**Paper account only.** The app refuses to start unless the broker address is `https://paper-api.alpaca.markets`.

## Views
- `/karthik`: case files. Verdict first, the evidence for and against side by side, the Judge's marks, and the daily running cost.
- `/family`: one representative family's passbook (an equal 1/14 share).
- `/owner`: a departures board you can read in five seconds.
- Add `?sample=1` locally to see sample data (made-up companies, clearly labelled). It's off in production.

## How a run works (`lib/runner.ts`, every 5 minutes in US hours)
1. **Lock and checks:** a run lock, duplicate runs skipped, and a run more than 30 minutes late places no buys (D12).
2. **Sync orders:** record fills, and cancel unfilled buys at 15 minutes (D7).
3. **Exits first, never blocked:** the Day 3 `cls` close, the 10% cap trim, and exits when new facts break the reason (D6–D8, D13).
4. **New cases:**
   - The Clerk collects news (Alpaca news plus EDGAR 8-Ks) since the previous close, checks that each link opens, and removes duplicates.
   - The Advocate and the Challenger argue.
   - The Judge scores the case (every AI mark needs a word-for-word quote) and sizes it 5–8%.
   - A limit buy goes in at +0.5%, but only if `ORDERS_ENABLED=on`.

## Files
- `DECISIONS.md`: the owner's 14 decisions
- `REVIEW.md`: the consistency review and provisional choices
- `TRUST.md`: the trust maths
- `WALKTHROUGH.md`: one real filing taken through every stage by hand
- `SCHEDULE.md`: the compressed build and test plan
- `DASHBOARD.md`: the three views

## Setup (the owner pastes every key; none are in this repo)
1. Copy `.env.example` to `.env`, and put the same names in Vercel → Settings → Environment Variables.
2. Neon: create a database and paste `DATABASE_URL`. Tables are created on first use, and the ledger has a database trigger that blocks edits and deletes.
3. Resend:
   - Add a receiving webhook for `email.received` pointing to `https://<app>/api/inbound`, and paste its signing secret as `RESEND_WEBHOOK_SECRET`.
   - Set `SYSTEM_EMAIL` to the system's address.
4. GitHub → Settings → Secrets: add `APP_URL` and `WATCHDOG_SECRET` for the outside check (`.github/workflows/watchdog.yml`).
5. Step 6 test (the owner runs it once, after approving): `node --env-file=.env scripts/broker-test.mjs SPY`
6. Go live: set `ORDERS_ENABLED=on` in Vercel. Until then every passed case is filed as "passed, orders off".

## Tests
`npm test`: the ledger replays the same every time, plus the rubric gates, sizing, cash floor, cap and trim, re-entry, holidays, email rule bounds, trust, and the paper-only guard.
