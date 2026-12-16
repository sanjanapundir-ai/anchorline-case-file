# Consistency review of D1–D14 (16 Dec 2026)

Every decision was read against the others, against the build prompt, and against the rubric the owner pasted on 16 Dec.
Where the code had to pick something to run, it says **Code does**. Those are provisional choices made by Claude, and the owner confirms or changes each one.

## Contradictions (two recorded things can't both be true)

| # | Where | The clash | Code does | Owner decides |
|---|---|---|---|---|
| 1 | Pasted rubric vs section 6 and D3 | Section 6 scores **five questions 0/1/2**. Its "10-item test" means testing the rubric on **10 past news items**, not a 10-dimension rubric. The pasted rubric also has three problems: its freshness tiers ("<60 min", "1–3 h") contradict D3's single clock rule; item 9 (">3% gap = 0") brings back the price cap D3 rejected; and "70 passes only if not fluff" is a judgment code can't apply. Its points don't add up either (0/5/10 × percentage weights gives 10, not 100). | Uses the pasted 10 dimensions, with freshness = D3's clock rule, item 9 = valid quote and spread only, no "fluff" clause, scaled to 100, pass mark 70, gates 1–4. Section 6's rule "no quote means 0" is kept: any AI mark without a word-for-word quote scores 0. | Keep this rubric, or go back to the five questions |
| 2 | D12 vs D14 | D12 **rejected** switching to a backup AI model. Claude's D14 build note said to turn on Anthropic's refusal fallback, which *is* a backup model. That was Claude's mistake. | Follows D12: a refused or failed AI call means no case, and it's logged | Strike the D14 note |
| 3 | D7 vs D13 | D7's "midday retry check that **sells** anything still open" would sell at midday, ahead of the `cls` close. D13 says sell at the close, with 3:30 pm ET as the fallback. | Midday only makes sure `cls` is queued. A market sell happens at 3:30 pm ET (market mode) or at 3:45 pm ET if no `cls` is queued. | Confirm |
| 4 | D1 vs D5 | D1 lists analyst **downgrades** as a backup signal that can open a case. D5 is buy-only. | Downgrades never open a case | Confirm |
| 5 | D11 | A 3% cap gives a trim line of 2.5%, which is below the 3% smallest position size | The smallest size is clamped to the trim line | Confirm |
| 6 | D13 text | It says "only two US sessions are left". Three are: tonight's Wed 16, Thu 17 and Fri 18. | — | Wording fix |
| 7 | D7 notes | "Still to be checked in the official docs". Appendix A has since checked them. | — | Wording fix |

## Gaps (something the code needs that no decision says)

| # | Gap | Code does (provisional) |
|---|---|---|
| 8 | **How often it runs** was never decided | Every 5 minutes, 9:00–15:55 ET on weekdays, plus syncs at 4:05 and 4:20 pm ET. The 15-minute cancel therefore lands 15–20 minutes after the order. |
| 9 | **Evening report time** was never decided | 7:00 pm IST on weekdays. The watchdog sends a fallback report if nothing has gone out by 7:45 pm IST. |
| 10 | **Last buy time on ordinary days** | 3:30 pm ET (leaves room for the 15-minute cancel before the 3:50 pm `cls` cutoff). Friday 18 stops at 2:00 pm (D13). |
| 11 | D1's "stricter bar" for backup signals | Pass mark 80 for Form 4 and analyst items, 70 for everything else |
| 12 | **The family's share** (brief: "one representative family") | An equal 1/14 |
| 13 | Two good cases, cash for one (section 10) | Highest score first, then earliest news. A buy that cash covers for **less than half** its planned shares is not placed. |
| 14 | How trust changes decisions (D1 says newswires are "weighted by trust") | Trust pauses a source and kind of news only after 3 closed cases and below 0.35 (TRUST.md). It never changes a score. |
| 15 | Who can send from squad_1, for the D11 test | Unknown. Someone must send one real email from squad_1 before graders do. |
| 16 | DMARC "gray" (**resolved 16 Dec: gray accepted when SPF or DKIM passes, see D11**) | Resend returns `gray` when a domain's DMARC policy is `p=none`. D11 requires `pass` for all three, so if mesaschool.co uses `p=none`, **every genuine email will be refused**. The test email shows this. |
| 17 | Scheduler target | Vercel Schedules calls URL paths protected by `CRON_SECRET`, instead of the private function targets D14 described. Next.js's build output names make function targets unreliable to set up today. |

## Checked and consistent

- D3, D9 and D13 use the same clock: since the previous close, Day 1 is the opening day, and the final close is Friday.
- D6 and D11: sizes come from the formula and are clamped under the trim line, which a test covers.
- D4 and D8: the AI reports a factual clash with two quotes, and code acts on it.
- D10 and D13: Friday same-day trades count, and small fills are labelled.
- D12 and D14: the run lock, duplicate executions skipped, runs more than 30 minutes late place no buys, and the outside check runs on GitHub.

## Changes on 16 Dec (afternoon)

| # | Change | Why |
|---|---|---|
| 18 | News evidence order: a primary link inside the article, then the article itself (or its page summary), then the company's SEC filing at the same time, then Alpaca's licensed copy | Benzinga, GlobeNewswire and Business Wire refuse automated readers (403). We don't disguise the reader as a browser to get past that. A page summary or licensed copy scores 5, not 10, on the source mark. |
| 19 | Ledger fills come from Alpaca's fill activity feed, one row per fill, never counted twice | Exact match with Alpaca (section 12) |
| 20 | Run lock stays a lock table, not `pg_try_advisory_lock` | Neon's serverless driver sends each query over HTTP; an advisory lock would be released the moment the query returns |
| 21 | Opening balance recorded from Alpaca when orders are switched on | So the step 6 test order doesn't leave a permanent difference |
