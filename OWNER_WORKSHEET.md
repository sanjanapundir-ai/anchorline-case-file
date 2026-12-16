# Owner worksheet: put DECISIONS.md in your own words

Section 12 asks: *"Can I explain every line in DECISIONS.md without opening it?"*
This worksheet gets you there in about 40 minutes.

- **Part A:** write one or two sentences per decision, in your own words. Don't copy and paste. If you can't write it, that's the line to re-read.
- **Part B:** accept or change each provisional choice the code made.
- **Part C:** close this file and answer the quiz out loud.

When you're done, send me Part A and Part B. I'll copy your words into DECISIONS.md word for word, and change the code wherever you change a default.

---

## Part A: your reason, in your words

| # | Decision (short) | Answer this question in your own words | Your words |
|---|---|---|---|
| D1 | Filings, earnings, regulators, wire releases, plus backup signals. No social media, no economic news. | Why are insider buys and analyst upgrades worth keeping, when they're weaker evidence? | |
| D2 | Primary sources. Every source starts equal. Open-access links only. | Why equal trust on day one, not EDGAR first? | |
| D3 | News must come after the previous 4 pm ET close. No price cap. | Why did you drop the 3% "already moved" cap? | |
| D4 | A factual clash means no case. Only explicit corrections count. | Why not let the newer story win? | |
| D5 | Buy only. | What's wrong with buying a rival after bad news? | |
| D6 | 5–8% scaled by score, 10% cash, trim back to 9.5% above 10% | What happens to the portfolio if your 5 biggest positions fall 10%? | |
| D7 | Limit order at +0.5%, cancelled at 15 min, `cls` exit on Day 3 | Why a limit order for buys but a market order for exits? | |
| D8 | Sell when facts break the reason, or at the Day 3 close. No stop-loss. | Why is a stop-loss checked only at each run not a real floor? | |
| D9 | One position per stock. Re-entry next day, on new news only. | Why not add to a winner? | |
| D10 | One case = one trade. Small fills count, with a label. | Why count a 30% fill at all? | |
| D11 | Emails change bounded numbers and restrictions, never the locked rules. Must pass the sender, SPF, DKIM and DMARC checks. | How does the system tell Karthik from someone pretending to be Karthik? | |
| D12 | Any doubt blocks new buys. Exits and the report always run. Outside check. | Why is not buying always safe, but not selling isn't? | |
| D13 | Buys until 2 pm ET on Friday. Everything sold at Friday's close. Alpaca's number is final. | Why use Alpaca's value, not our own? | |
| D14 | Vercel (Pro planned), Neon, Resend, Sonnet 5.5 on both sides | Why the same model for Advocate and Challenger? | |

## Part B: accept or change (from REVIEW.md)

Write **OK** to accept, or your change.

| # | What the code does now | OK / change |
|---|---|---|
| 1 | Rubric: your 10 dimensions, gates 1–4, pass mark 70/100, freshness = D3 clock, no ">3% gap" rule, every AI mark needs an exact quote | |
| 2 | If the AI refuses or fails, there's no case (no backup model) | |
| 3 | Day 3: `cls` queued at the first run that day. Market sell only if `cls` fails (at 3:00 pm ET on the Hobby plan). | |
| 4 | Analyst downgrades never open a case | |
| 5 | If the cap is emailed down to 3%, the smallest size drops to 2.5% | |
| 6 | (Wording) Three sessions were left on 16 Dec, not two | |
| 7 | (Wording) Alpaca facts are now checked in Appendix A | |
| 8 | A run every 5 minutes on Pro, every 15 on Hobby, plus a 5-minute GitHub trigger | |
| 9 | Evening report at 7:00 pm IST. Fallback by 7:45 pm. | |
| 10 | No new buys after 3:30 pm ET on ordinary days | |
| 11 | Backup signals need 80, not 70 | |
| 12 | The family's share is 1/14 | |
| 13 | Two cases and cash for one: higher score first. No buy if cash covers less than half the planned shares. | |
| 14 | Trust only pauses a source and kind of news (after 3 cases, below 0.35). It never changes a score. | |
| 15 | Who sends the test email from squad_1? Name the person: | |
| 16 | DMARC "gray" (domain policy `p=none`) counts as genuine **only if** SPF and DKIM both pass. Gray DKIM means the signature doesn't match the sender's domain. | |
| 17 | The scheduler calls protected URLs (`CRON_SECRET`) | |

**Trust maths (TRUST.md), four choices:**
- Per kind of news as well as per source? ___
- "Wrong" = worse than the market? ___
- 3 closed cases before trust counts? ___
- Pause only, no size cut? ___

## Part C: closed-book quiz (answer out loud; the answers are in DECISIONS.md)

1. A press release says $500M and a news story says $50M. What happens?
2. You bought on Wednesday. When is the latest you sell, and how?
3. Karthik emails "raise the cap to 15%". What does the system do and reply?
4. The AI is down at 9:45 am ET. What still happens?
5. A case scores 82. What size, roughly, and why?
6. The order filled 40 of 100 shares. Does it count toward 20?
7. Someone emails from karthik.anchorline@gmail.com. What happens?
8. Why does every AI mark need an exact quote?
9. The scheduler dies on Thursday night. Who notices, and what do they do?
10. Why is the final value Alpaca's number?
