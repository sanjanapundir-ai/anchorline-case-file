# Compressed build and test schedule

Written at 11:45 am IST on Wednesday 16 December 2026. All times are IST unless marked ET (New York).

**What's fixed:**
- **US sessions:** 8:00 pm to 2:30 am IST, Monday to Friday. **Three sessions are left**:
  - Wednesday 16
  - Thursday 17
  - Friday 18

  (Earlier notes said two. Tonight's Wednesday session was missed in that count.)
- **Hard close:** Friday 18 Dec at 4:00 pm ET (2:30 am IST on Saturday 19). This is the owner's working assumption until Mihirr confirms (DECISIONS.md, header).
- **Friday:** no new buys after 2:00 pm ET (12:30 am IST). Every open position is sold at the close (D13).

**What's compressed, and what it costs:**

| Build prompt step | Normal | Compressed | What we give up |
|---|---|---|---|
| 5. Rubric test on 10 items | Before the Broker | Same day as the Broker, Thursday | Less time to fix the rubric if it disagrees with the owner |
| 6. Broker test order | After steps 3–5 | **Brought forward to tonight**, as a standalone script | Not tested with the full pipeline. It answers the `cls` question 24 hours sooner. |
| 7. Dress rehearsal | A full session, orders off | **The first hour of Thursday's session**, orders off | Only part of a session is covered without orders |
| 8. Report, inbox, dashboard | Before go-live | A **basic evening report** before go-live. The **dashboard and the full report** come on Friday during the IST day. | The dashboard is live for only one session |
| 10. Break tests | Before go-live | Before Thursday's go-live, in the Judge and runner tests | Nothing; they're required |

The section 12 item "Has it run a full session with nobody touching it?" is checked against **Friday's** session.
Nobody touches anything after go-live on Thursday.

---

## Wednesday 16 Dec (today)

| Time (IST) | Who | What | Done when |
|---|---|---|---|
| 12:00–13:30 | Owner | Read REVIEW.md. Resolve the 13 consistency items, especially items 1–6, which block the code. | Answers written into DECISIONS.md |
| 12:00–13:30 | Owner | Rubric (section 6): choose between the five-question rubric and the pasted ten-dimension one, then set the pass mark, the automatic "no" questions and any double weight. | Recorded in DECISIONS.md |
| 13:30–14:00 | Owner | Trust math (TRUST.md): answer the four questions marked **Owner decides** | Recorded |
| 14:00 | Owner | Approve the paper walkthrough (WALKTHROUGH.md). This is **step 2 done**. | Go-ahead |
| 14:00–14:15 | Claude + owner | Make the repo, add `.gitignore` before the first commit, and add a `.env.example`. **The owner pastes the keys into `.env` themselves.** | First commit |
| 14:15–18:00 | Claude | **Step 3, Ledger:** an append-only table, corrections that point to the old entry, and a replay test (same entries give the same portfolio) | Replay test passes. Owner go-ahead. |
| 14:15–18:00 | Claude | **Step 4, Judge:** rubric gates, sizing, cash floor, 10% cap and trim, clock rule, Friday cutoff, re-entry, day counting with holidays. No AI and no broker. Includes the break tests that don't need a live system. | Tests pass. Owner go-ahead. |
| 18:00–19:30 | Claude | Standalone Broker script: it refuses to start unless the address is `paper-api.alpaca.markets`, sets `no_shorting`, places and cancels one limit order, and does a 1-share buy plus a `cls` sell | Script reviewed by the owner |
| **20:15** | **Owner runs it** | **Step 6:** place and cancel one small limit order, then buy 1 share of a liquid stock and queue a `cls` sell for **today's** close. **Only after the owner approves the exact order.** | Order IDs logged |
| 02:30 (Thu) | (nobody) | The market closes. The `cls` result is in Alpaca by the morning. | Nothing to do |

No evening report tonight: nothing is built yet. Monday to Wednesday's reports are missed, and the Thursday report should say so.

## Thursday 17 Dec

| Time (IST) | Who | What | Done when |
|---|---|---|---|
| 09:00 | Claude + owner | Read the `cls` test. **If it filled at the close**, the queued Day 3 exit stands. **If it was refused or expired**, switch to the 3:30 pm ET market sell (D13). | Written in Appendix A |
| 09:00–10:30 | **Owner** | Mark the 10 past news items by hand **before** seeing the system's marks. At least 3 should look great but fail. | Owner's marks saved |
| 09:00–13:00 | Claude | **Step 5:** the Clerk (EDGAR, regulators, wires, Alpaca news for discovery; link check; duplicate removal; time saved), the Advocate and the Challenger (Sonnet 5.5, separate calls, quotes checked word for word against the source by code) | Clerk test passes |
| 13:00–14:00 | Claude + owner | **10-item rubric test:** compare the system's marks with the owner's. The owner decides each disagreement. | Disagreements resolved |
| 13:00–17:00 | Claude | Run loop on Vercel Schedules (run lock, `executionId`, late check, case cap). Outside check on GitHub Actions. Resend sending, plus the inbox for email changes. **A basic evening report.** | Deployed |
| 15:00 | Owner | Approve a **busy-day and a quiet-day sample** of the basic report, on a phone. | Approved |
| 16:00 | Owner (or whoever controls squad_1) | Send **one real email from squad_1** to test SPF, DKIM and DMARC (D11). Send one fake from another address too. | Both results recorded |
| 17:00–18:30 | Claude | Run the section 10 break tests on the deployed system. Show the results. Collect the owner's three failures. | All tests shown |
| **by 19:00** | System | **First evening report** to squad_1. Time to be decided by the owner (REVIEW item 9). | Email received |
| **20:00–21:00** | System, orders **off** | **Step 7 (shortened):** a live dry run. Real news, real cases, verdicts logged, no orders. | Owner reads the log |
| **21:00** | Owner | **Go-ahead for step 9.** Orders on. **From here, nobody touches it.** | Switch flipped and logged |
| 21:00–02:30 | System | Live paper trading. Thursday buys are sold at Friday's close (D13). | — |

## Friday 18 Dec

| Time (IST) | Who | What | Done when |
|---|---|---|---|
| 09:00 | Claude + owner | Check the overnight session: ledger against Alpaca, each case readable in a minute | Checked |
| 09:00–10:00 | Owner | Approve the dashboard sketches (DASHBOARD_SKETCHES.md). Choose the typeface, spacing and accent colour, with one sentence each. | Approved |
| 10:00–17:00 | Claude | **Step 8:** dashboard (three views), full evening report. Deployed **without** touching the trading job. | Live link |
| by 19:00 | System | Evening report | Received |
| 20:00–02:30 | System | Live. No buys after **00:30 IST** (2:00 pm ET). `cls` on all positions by **~01:00 IST**, with Alpaca's cutoff at 02:20 IST. Fallback market sells at **02:00 IST** (3:30 pm ET) if `cls` failed. | All flat at 02:30 |

## Saturday 19 Dec

- **Final value:** Alpaca's account value at the close.
- **Section 12 checklist:** every item answered yes or no, with proof.
- **Submission:** the live link, the repo, the paper key pair through the course form (the owner does this), and the system's email address.

## What would wreck this schedule, and the fallback

| Risk | Fallback |
|---|---|
| Owner decisions not in by 14:00 today | Ledger work can start anyway. The Judge waits for the rubric. |
| `cls` test ambiguous | Use the 3:30 pm ET market sell. It's safe either way. |
| Step 5 slips past 17:00 Thursday | Thursday stays a dry run, and go-live moves to Friday 8 pm IST. That gives one live session, and very few trades. |
| Resend inbound or the DMARC test isn't working by Thursday | Refuse **every** emailed rule change and log it. A refused genuine email is the lesser failure (D11). |
