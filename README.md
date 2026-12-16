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
1. `cp .env.example .env` and fill in the values in your own editor.
2. `npm run smoke-test`: read-only checks against Alpaca, SEC, Neon, Anthropic and Resend. No orders, no email.
3. `npm run push-env`: copies every key in `.env` to Vercel (Production) without printing any value. Then `vercel deploy --prod`.
4. Resend: add a receiving webhook for `email.received` to `https://anchorline-case-file.vercel.app/api/inbound`. Put its signing secret in `RESEND_WEBHOOK_SECRET`, and the receiving address in `INBOUND_ADDRESS`.
5. GitHub (`gh auth refresh -s workflow` once): move `ops/pilot-watchdog.yml` to `.github/workflows/`, and add the secrets `APP_URL` and `WATCHDOG_SECRET` under Settings → Secrets → Actions.
6. Step 6 test (the owner runs it once, after approving): `npm run broker-test -- SPY`.
7. Go live: set `ORDERS_ENABLED=on` in `.env`, run `npm run push-env` and redeploy. The paper account must hold no positions at that moment; its cash becomes the ledger's opening balance.

## Tests
`npm test` (34 tests, including the section 10 failure scenarios against fake Alpaca/Neon/AI): the ledger replays the same every time, plus the rubric gates, sizing, cash floor, cap and trim, re-entry, holidays, email rule bounds, trust, and the paper-only guard.
