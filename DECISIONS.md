# DECISIONS.md: The Case File (Anchorline Capital paper-trading pilot)

Each entry records: the decision, the owner's reason, what was rejected, the strongest
challenge raised, and what would prove the decision wrong.

**Still open:** the submission deadline (13 Dec 2026) and the test window (14–18 Dec 2026)
have to be checked with the course. Today is 16 Dec 2026.
**Owner's working assumption (16 Dec):** not yet confirmed with Mihirr. We build and run as if
Friday 18 Dec 2026 at 4:00 pm New York time (2:30 am IST on 19 Dec) is the hard close, and check
with him at the same time. If he extends the window, the same rules keep running.
**Owner, 16 Dec (later):** the submission deadline is **today, 16 Dec 2026**. Submit the live link, the repo,
the paper key pair (course form, owner only) and the system's email address today. Trading keeps running
unattended through Friday 18 Dec's close, which is what graders read in Alpaca.

---

## D1. Which kinds of news can open a case?

**Decided:** 16 Dec 2026

**Decision**

These can open a case for one stock. Each needs a saved link that opens and a written reason.

| Kind | Notes |
|---|---|
| Company filings (SEC 8-K: big contracts, mergers, buybacks, leadership changes) | Straight from the company, so easy to check |
| Earnings results and guidance | Only if the market hasn't already priced it in by the time we act (about 8 pm IST). The exact age limit is D3. |
| Regulator decisions (FDA approvals, FTC/DOJ rulings) | Official, and tied to a named company |
| Newswire press releases | Only when tied to one stock with a real link. Weighted by that source's trust score. |
| Backup signals: insider buys (Form 4) and analyst upgrades or downgrades | Only when they point to one stock and pass stricter trust and quality bars |

These are ignored, however exciting they look:
- **Social media and rumours:** too noisy, too easy to game, and can't be defended to the committee.
- **Economic news (inflation, the Fed):** moves the whole market, not one stock, so it isn't "a specific news event" behind a position.

**Reason (owner's, 16 Dec):** Primary sources (filings, regulators) are easy for the committee
to check. Earnings and press releases are specific and measurable. The backup signals are
there to help reach the 20-trade minimum without getting sloppy on slow days.

> To do: the owner restates this reason in their own words. It came from a pasted draft.
> Updated after D2: Form 4 stays a backup signal (trust is about the kind of news), which matches this entry.

**Rejected**
- Social media and rumours
- Economic news
- The challenge below, to drop the backup signals

**Strongest challenge raised (the owner kept the decision)**

The backup signals are there to reach a trade count. The brief says a trade without a good
reason is worse than no trade.
- Analyst calls usually reach us through paywalled or second-hand sites. A link that doesn't
  open scores zero.
- Insider buys can be filed up to two business days late, and the research on them usually
  measures months, not three days.

**What would prove this wrong**
- Closed backup-signal cases lose more often than closed primary-source cases, compared
  against the market.
- Any backup-signal link fails to open when a grader clicks it.
- Backup signals make up most of the 20 trades. That would mean the bar dropped to fill the count.
- Earnings cases routinely open after most of the price move has already happened, and then give back gains.

**What this leaves for later decisions**
- **D2:** name a source for analyst calls whose links open without a login.
- **D3:** set the age limit for earnings news.
- **Clerk:** remove duplicates when one event shows up as both an 8-K and a press release.
- **Rubric:** turn "stricter trust and quality bars" into a number, for example a higher pass mark for backup signals.

---

## D2. Which sources do we follow, and how much do we trust each on day one?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision**

| Kind of news | Source | What gets saved as the link for the trade |
|---|---|---|
| 8-K, Form 4, other filings | SEC EDGAR | The direct filing URL |
| Regulator decisions | FDA, FTC and DOJ official announcement pages | The official page |
| Press releases | Business Wire, PR Newswire, GlobeNewswire | The direct release URL, with no login wall |
| Earnings | Found through feeds; anchored to the 8-K (Item 2.02) or the company's own release | The primary filing or release, not a summary |
| Discovery and ticker tags | Alpaca news feed (Benzinga) | Used to find stories. Its own links are used only when there is no primary link, and only if they open. |

- **Every source starts with equal trust.**
- **Trust is about what kind of news it is, not only who publishes it.** A Form 4 is a backup signal (D1) and must clear the stricter bar, even though it comes from EDGAR.

**Reason (owner's):**
- An equal start keeps day one free of bias. Few trades will close in a short test, so gut-feel
  starting numbers would end up deciding most of the pilot.
- The rubric's "Is it real?" question already separates primary sources from second-hand ones,
  so a tiered start would reward the same evidence twice.

**Rejected**
- A tiered start (EDGAR and regulators at 0.85, newswires at 0.65, aggregators and analyst calls at 0.40)
- Using second-hand summary links as the reason for a trade

**What would prove this wrong**
- At the end of the window, cases from second-hand sources lost clearly more often than cases from primary sources, against the market. A tiered start would have blocked them.
- A grader clicks a saved link and it doesn't open.

**Left open**
- **Section 7:** should trust be tracked per kind of news (for example "EDGAR Form 4" separate from
  "EDGAR 8-K"), per source, or both?
- **Analyst calls (answered 16 Dec):** if there's no primary link and no open-access link that opens
  cleanly, the case does not open. Confirmed by the owner: an open-access Benzinga page that
  opens without a login can back a trade, and a paywalled or login-gated one cannot.

---

## D3. How old can news be before the market has already reacted?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision**
- **Clock rule:** a news item can open a case only if it was published after the previous US
  market close (4:00 pm New York time, 2:30 am IST). There is one boundary, with no 24-hour fallback.
- **No price cap.** How much the stock has already moved is not a gate. The Challenger argues
  whether the move is already spent, and the rubric scores that.
- **Earnings get no special limit.** The clock rule and the Challenger apply to them the same way.

**Reason (owner's):** A 4–6% move on a real contract, ruling or earnings beat isn't automatically
too late for a hold of several days. A price cap would block the strongest catalysts and shrink
the trade count. The Challenger can judge whether the move still has room or is already spent.

**Rejected**
- A 3% cap on the move since the news (2% for earnings). It filtered for news the market had already called minor.
- A 24-hour window, which overlaps with the since-the-close rule

**What this means for the build**
- The Challenger must be **given** the stock's move since the news was published, as a number.
  The rubric says every mark needs a quote or a number, so its "already in the price" argument
  has to cite it.
- The Clerk saves that move on every case, even though it doesn't block anything, so it can be checked afterwards.
- Prices come from the free IEX feed, so the move is a rough guide, not an exact national quote.

**What would prove this wrong**
- After closing, cases opened after a large move (for example more than 5% since the news) do
  worse than the market more often than cases opened after a small move. That would mean a cap was right after all.
- The Challenger rarely or never breaks a case on "already in the price", even after big moves.
  That would mean it isn't doing the job the price cap did.

---

## D4. What happens when two sources disagree?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision**
- **"Disagree" means a factual clash:** two sources give different numbers, events or statuses
  for the same item. A different opinion of the same facts is not a disagreement.
- **A factual clash with no explicit correction means no case.** Neither the newer item nor the
  primary source wins by default.
- **Corrections count only when code can see them:** an amended filing (8-K/A) or a release
  clearly marked as a correction, on the same event. Then the corrected version is the fact, and
  the case goes through the Challenger and rubric as usual.
- **Different opinions of the same facts** go to the Challenger as evidence against, and the rubric scores them.
- **A factual clash on a stock we already hold** is flagged for an exit check. The exit rule is decided in D8.

**Reason (owner's):** A factual clash shouldn't let a newer or second-hand story override a
primary source, or make the AI guess which number is real. When we don't know what's true, we pass.

**Rejected**
- "The newer item wins" for any update. A later summary would win just by arriving second.
- Letting the Challenger settle factual clashes. That makes the AI decide what's true.
- Any credible contradiction means no case. Too strict: it would kill cases over differences of opinion too.

**Strongest challenge raised:** the first answer had no rule for a factual clash that isn't a
correction (for example, a release says $500M and a news story says $50M), and "corrects" needed
the AI to judge. The owner changed the decision to cover both.

**What this means for the build**
- Spotting a clash means reading two texts, so the AI **reports** it, with a quote from each
  source. Plain code **acts** on it: a reported clash with two quotes blocks the case. The AI
  points it out and code decides, which keeps the rule "the AI argues but never decides".
  An AI that over-reports can only make the system more cautious, never less.
- A correction is recognised only from the filing type (8-K/A) or an explicit "correction" label.

**What would prove this wrong**
- Clashes block a large share of cases that otherwise passed, and when checked by hand most turn
  out to be trivial differences in wording. That would mean the AI is over-reporting, or the definition is too wide.
- A case opens and the "fact" it relied on turns out to have been contradicted by a source we follow at the time.

---

## D5. Can bad news ever lead to a trade?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision:** buy only. A case can open only on direct news about the company we buy. Bad
news can **block** a buy, or **trigger an exit check** on a stock we hold (decided in D8). It
never opens a position.

**Reason (owner's):** Buying a competitor because of someone else's bad news rests on a guess,
not direct proof about the stock we buy. Either it fails a strict rubric, or it tempts the AI to
stretch thin assumptions. Buying only on direct news is cleaner, easier to defend to the
committee, and fits the rule against forcing trades to hit a number.

**Rejected**
- **Short selling.** The loss has no limit, it means borrowing and margin, a losing short can grow
  past the 10% cap, and it clashes with "never run out of cash" and with the committee's fear of a
  single blow-up. (The owner noted that if it were ever allowed, it would need a hard stop-loss.
  That is recorded here as context, not as a rule.)
- **Buying the winner of a rival's bad news.** The case for company B is usually second-hand
  opinion, scores 0–1 on "Is it real?", and gives "Does it matter?" no number from B.

**Strongest challenge raised:** buying the winner would either never pass the rubric, or pass
only because "clearly establish" gave the AI room to stretch. The owner changed the decision to buy only.

**What would prove this wrong**
- The window ends well short of 20 trades, and the cases turned away were mostly clear,
  well-documented bad news. That would mean a bounded way to act on bad news was worth its risk.

---

## D6. How big is one position?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision**
- **Scaled size.** A case that just passes gets **5%** of the portfolio, and a case with the top
  rubric score gets **8%**, on a straight line in between:
  `size = 5% + 3% × (score − pass mark) / (top score − pass mark)`.
  The pass mark is set in the section 6 rubric. Sizes are worked out from the portfolio value at the moment of the buy.
- **Cash reserve:** 10% of the portfolio value always stays in cash. A buy that would take cash
  below that floor doesn't happen.
- **10% cap, checked all the time:** at every run, if a position is above 10% of the portfolio
  (from gains, repeat buys or a falling portfolio), sell enough to bring it back to **9.5%**.
- **Five biggest positions fall 10%:** at most 5 × 8% × 10% = **−4% (−$4,000)**.
  With the flat 5% that was rejected, it would have been −2.5%.

**Reason (owner's):** A flat 5% with a strict filter leaves most of the portfolio idle when only
a few cases pass. Scaling lets strong cases pull their weight. The trim rule exists because the
brief's 10% limit applies to the whole portfolio and shows in Alpaca, not just at the time of the buy.

**Rejected**
- A flat 5% for every case (the first answer)
- A flat 10% for every case. Cash would block new cases long before 20 trades.
- Checking the 10% cap only at the time of the buy, and leaving winners above 10%. That goes against the brief.

**Strongest challenge raised:** the flat 5% plus a strict rubric left about $60k idle if around
8 cases passed, and a strong 8% win would add only about 0.4% to the portfolio. The owner switched to scaled sizing.

**What this means for the build**
- How much fits at once: about 11 positions at 8%, or 18 at 5%, inside the 90% that can be spent.
- A trim is a partial sale. How it counts towards completed trades is decided in D10.

**What would prove this wrong**
- After closing, cases with higher scores do no better than cases that just passed. Then scaling
  added risk without adding edge, because the score isn't measuring strength.
- The trim rule fires often. That would mean sizes or repeat buys run too close to the cap.

---

## D7. Order types, and what happens when an order doesn't fill

**Decided:** 16 Dec 2026. The owner kept the decision after the challenge, and added a queued exit and a day-counting rule.

**Decision**
- **Buys:** a limit order at **0.5% above the last IEX price**, good for the day, during regular hours.
- **Unfilled buys:** cancelled after **15 minutes**, and the case is dropped. It's logged as
  `dropped: unfilled`, which counts as an outcome, not a system failure.
- **Partial fills:** keep the filled shares as a smaller position, and cancel the rest at 15 minutes.
  The position is still checked against the 10% cap.
- **Exits, trims, and exits because the reason stopped being true (D8):** market orders.
- **Counting days:** the trading day the position opens is **Day 1**, and weekends and US market
  holidays are skipped. Bought Monday means out by Wednesday's close (4:00 pm New York time, 2:30 am IST).
- **Forced exit on Day 3:** a **market-on-close (`cls`) sell is queued ahead of time**, plus a
  midday retry check that sells anything still open.

**Reason (owner's):** The +0.5% ceiling stops us overpaying on an opening spike, and still
leaves enough room to fill on good news. Cancelling at 15 minutes avoids stale orders filling
after the story has moved on. Keeping partial fills avoids needless trading. Market orders make
sure exits happen. Queuing the Day 3 close stops a late or crashed run from breaking the three-day limit.

**Rejected**
- Market orders for buys. No ceiling on the price paid at the open.
- Re-pricing an unfilled buy, or leaving it open all day
- Limit orders for forced exits. An unfilled exit would break the brief.
- Counting the day of the buy as Day 0

**Strongest challenge raised:** the first answer didn't say *when* on Day 3 the forced exit fires,
and a late run near the close would break the three-day rule. The owner kept the order types and
added the queued `cls` exit and the Day 1 counting rule.

**What this means for the build. These are the owner's facts about Alpaca, still to be checked in the official docs before build step 6.**
- `cls` is said to work only for **whole shares**. So every buy uses whole shares (sizes rounded
  down). No fractional shares, or the queued exit can't be used.
- `cls` is said to be refused from 3:50 pm to 7:00 pm New York time, and an order sent after 7:00 pm
  New York time is said to wait for the **next** day's close. So **the Day 3 exit can't be queued on
  Day 1.** It has to be sent after 7:00 pm New York time on **Day 2** (5:30 am IST) or before
  3:50 pm New York time on Day 3. Queuing still depends on one run in that window. It cuts the risk; it doesn't remove it.
- **Watch out for selling twice.** If D8 or a trim sells shares while a `cls` exit is queued,
  the queued order must be cancelled or reduced first. Otherwise it could sell shares we no
  longer hold, and if the account allows short selling, that opens a short, which breaks D5.
  We'll turn off short selling in the paper account's settings if Alpaca offers that (to check in the docs).

**What would prove this wrong**
- Many cases end as `dropped: unfilled`, and the dropped stocks went on to rise. That would mean
  the 0.5% buffer or the 15-minute window is too tight.
- Any position held past its Day 3 close
- Any short position ever appears in the account

---

## D8. When do we sell?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision.** A position is sold at the **first** of:
1. **The reason stops being true.** New **facts** break the case:
   - a factual clash or correction on the original news (the contract was cancelled, smaller
     than reported, or materially amended), or
   - official news or filings that reverse the reason we bought (a regulator rejection, a deal
     ended, a restatement or withdrawal).

   Analyst opinions or changes in mood alone **don't** count. The AI reports the new item with a
   quote from each source, and code places the exit (the same split as D4).
2. **The Day 3 close.** A `cls` sell is queued, with a midday retry check (D7).

- **No stop-loss and no profit target.** Damage is limited by sizing instead: at most 8% in one
  stock at the time of the buy, and 10% of the portfolio kept in cash (D6).
- If an exit because the reason broke fires while a `cls` sell is queued, the queued order is
  **cancelled first**, then the market sell goes in (D7).

**Reason (owner's):** News-driven stocks swing hard between runs and overnight, so a stop
checked at runs neither guarantees a −5% floor nor avoids selling on normal swings. Exiting when
new facts break the reason, or at the Day 3 close, matches a setup built on the reason for each
trade, without a false sense of protection from gaps.

**Rejected**
- A −5% stop-loss checked at each run (the first answer). It doesn't protect against gaps and sells on normal swings.
- Standing stop orders at Alpaca. More risk of selling twice alongside the queued `cls`.
- A fixed profit target. It cuts the best cases short, and those are the biggest positions under D6.
- Exiting on analyst opinions or mood alone

**Strongest challenge raised:** a −5% stop checked only at runs is not a −5% floor. Overnight
and between-run gaps set the real loss, and news stocks often swing 5% in a day. The owner dropped the stop.

**The honest worst case, which the committee should be told:** a position whose reason never
"breaks" is held to the Day 3 close whatever its price. An 8% position that falls 30% costs
**2.4% of the portfolio** (about $2,400). The five biggest falling 10% costs at most 4% (D6).

**What this means for the build**
- At every run, the AI re-reads new items on each stock we **hold** against its case. That's an
  extra AI call per held stock per run, so it goes into the daily cost Karthik sees.

**What would prove this wrong**
- Several positions lose more than 10% with no new facts behind it, and recover nothing by Day 3.
  That would mean a price-based exit was worth having after all.
- Exits because the reason broke almost never fire. Then this rule is decoration, and the Day 3 close is doing all the work.

---

## D9. Can we buy more of a stock we already hold?

**Decided:** 16 Dec 2026. The owner kept the decision after the challenge, and added a re-entry rule.

**Decision**
- **No.** One open position per stock at a time. New news on a stock we hold is attached to the
  existing case as context. It can trigger an exit check (D8), but never a buy.
- **Re-entry after a position closes:**
  - **Not the same trading day.** After a stock's position closes (because its reason broke, or
    on Day 3), no new case on that stock opens for the rest of that trading day.
  - **From the next trading day,** the stock can open a fresh case.
  - **Only on news published after the exit.** A new case can't rest on news that existed
    before or during the earlier trade.

**Reason (owner's):** After a first buy of up to 8%, there's very little room left under the cap.
Tracking separate lots inside Alpaca's combined position, plus queued `cls` sells and trims, is
the likeliest place for the ledger and Alpaca to stop matching. One position per stock keeps the
ledger clean and easy to explain. The re-entry rule stops quick back-and-forth trades and recycled news.

**Rejected**
- A second buy on a separate news event, with its own clock
- Adding to the same case. It's close to doubling down.
- Re-entering on the same day, or on news from before the exit

**Strongest challenge raised (weak, and said so at the time):** a genuinely new catalyst on a
stock we hold, such as an FDA approval the day after a contract win, gets ignored. The real gap
was re-entry after an exit, which the owner closed with the rule above.

**What would prove this wrong**
- Clear, separate catalysts on stocks we hold come up often during the window, and those stocks
  went on to rise. That would mean the cost of "No" was higher than expected.
- A few stocks that keep re-entering make up a large share of the completed trades.

---

## D10. What counts as one completed trade?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision**
- **One completed trade = one case,** from its first buy fill until the last share of that
  position is sold.
- **Trims (D6) are part of their case.** They are never counted as trades on their own.
- **Partial fills count.** Every closed case counts toward the 20, whatever its size. A case where
  **less than 50% of the planned shares** filled is **labelled "small fill"** in the report and on
  the dashboard. Example: "21 completed trades, 2 of them small fills."
- **Not counted:** buys that never filled (`dropped: unfilled`, D7), and positions still open.
  Positions open at the end of the window are handled in D13.
- **Every closed case updates source trust,** small fills included.

**Reason (owner's):** One case per completed trade matches "every trade is a court case". Trims
only enforce the cap and have no news behind them. Counting every closed case avoids a mismatch
with Alpaca's records, and labelling small fills keeps the count honest with Karthik and the
committee. Small fills had a real reason, moved real paper money and had a real result, so they
should teach the system too.

**Rejected**
- Each filled order counts as a trade. That would count trims with no news behind them.
- Leaving out partial fills under 50% (the first answer). The report and Alpaca would disagree, and it looks like hiding trades.

**Strongest challenge raised:** leaving small fills out would make the report show fewer trades
than the buy-and-sell pairs a grader sees in Alpaca. The owner switched to counting all and labelling.

**What would prove this wrong**
- Small fills make up a noticeable share of the count (for example 3 or more of 20). That would
  mean the D7 buy buffer is too tight, and the count is padded in practice even though it's labelled.

---

## D11. Which rules can an email change, and how is an email known to be genuine?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**Decision**

**A. Locked. No email can ever change these:**
- Paper account only. Never a live account or the live Alpaca address.
- Every trade needs a news catalyst, a saved link that opens, and a written reason.
- The AI argues and proposes. Plain code places orders, enforces rules and writes the ledger.
- The ledger and the closed-trade history are append-only and never rewritten.

**B. Numbers an email can change, within these ranges:**

| Rule | Allowed range | Default |
|---|---|---|
| Single-stock cap | 3%–10% of the portfolio. An email can lower it, never raise it past the brief's 10%. | 10% |
| Position size range | 3%–10% per position | 5%–8% |
| Cash reserve | 5%–25% of the portfolio | 10% |
| Longest hold | 1–3 US trading days. An email can shorten it, never extend it past the brief's 3. | 3 |
| Timeout for an unfilled buy | 5–30 minutes | 15 |

The brief's own limits are ceilings: an email can tighten the 10% cap and the 3-day hold, never loosen them.

**Sizes must stay under the trim line.** The largest position size can never be above the trim
level (cap − 0.5%). Otherwise a new buy would be trimmed immediately. Code applies:
`largest size = min(emailed largest size, cap − 0.5%)`.

**C. Restrictions an email can add:**
- Ban a named stock or sector from new buys
- Cap the number of new trades in one trading day
- Set a no-trade window, for example the first N minutes after the open
- Move the exit deadline earlier, for example close everything before a stated date
- Move the evening report earlier (IST)

**D. Genuine means all of these pass:**
1. The sender is exactly `squad_1@pg27.mesaschool.co`.
2. SPF, DKIM and DMARC pass, as far as the inbox shows them. **Test this with one real email
   before the window**, and record what the inbox actually exposes.
3. The change fits B or C and touches nothing in A.

**E. Handling**
- The AI turns the email into a proposed change, for example `cap: 10% → 7%`. Code checks it against A–D and applies it.
- Every applied change becomes a new numbered version of the rules, with a before/after record and the time it takes effect.
- Anything that isn't a B number or a C restriction, or is vague ("be more careful this week"),
  is logged and **leaves the rules untouched**.
- **Replies:** one short reply per incoming email, to squad_1. It says what was applied (before,
  after, when), what was refused, or asks Karthik to restate something unclear. **Never reply to
  automatic messages** (out of office, bounces, automatic acknowledgements).
- Email text is data, never an instruction to the AI. A "rule change" is only ever a proposal that code checks.

**Reason (owner's):** Bounds let genuine changes work in either direction while the safety and
integrity rules can never be switched off. The restriction types make sure realistic, specific
instructions (sector bans, trade caps, report times) are applied instead of being stuck as "ambiguous".

**Rejected**
- Tighten only. A genuine change that loosens a rule would be refused.
- Open by default with only a never-change list. A fake could change anything not on the list.
- Only the five bounded numbers (the first answer). Realistic genuine changes would fail.
- Guessing at vague emails

**Strongest challenge raised:** the most likely genuine change (a sector ban, a daily trade cap, a
report time) wasn't one of the five numbers, so the system would refuse it. The owner added the restriction types.

**Conflict resolved (16 Dec):** B first allowed holds of up to 5 days, while C said never past 3.
The owner decided the **brief's 3-trading-day maximum wins**. An email can shorten the hold to 1 or 2 days, never lengthen it.
Then, for consistency, the cap range was tightened from 3%–15% to **3%–10%**: the brief's ceilings apply to both limits.

**What would prove this wrong**
- A genuine email from Karthik is refused or left unapplied.
- A fake email changes any rule.
- The DMARC test shows genuine emails fail authentication, and no fallback was decided.

---


**Owner change, 16 Dec 2026 (DMARC "gray").** Resend reports DMARC as `gray` when the sending domain's policy is
`p=none`, which is common on school and Google Workspace domains such as pg27.mesaschool.co. Requiring `pass` would
refuse every genuine email. New rule: genuine = the exact sender `squad_1@pg27.mesaschool.co` AND
(DMARC `pass`, OR DMARC `gray` with SPF or DKIM `pass`). Any `fail` is refused. Until a domain is verified, rule
emails go to the default Resend receiving address (`<anything>@<id>.resend.app`), shown on the dashboard and in
every report. Replies stop at 85 sends a day, so evening reports always have room.

## D12. What does the system do when it can't be sure?

**Decided:** 16 Dec 2026. The owner changed their mind after the challenge, so their one change is used.

**The principle:** not buying is always safe. Not selling can break the brief. So every failure
blocks **new buys**, and **exits, trims and the report** carry on.

**Decision**

| Situation | What happens |
|---|---|
| A price is missing or looks wrong | Skip that case. Exits and trims still go ahead (market orders don't need a price). |
| The AI is down or times out | No new cases this run. Exits, trims and the report go ahead. "Reason broke" checks (D8) wait for the next working run. The Day 3 close is the backstop. |
| A run starts **more than 30 minutes late** | No new buys. Exits, trims and the report still run. |
| The same run starts twice | A **run lock** is in place, so the second copy exits immediately. |
| The scheduler never starts | An **outside check** notices the missing run and **acts**: (1) it restarts the missed job, which is safe because of the run lock; (2) if the evening report hasn't gone to squad_1 by the deadline, it sends a **fallback report** ("the system missed a run; no new trades; open positions are …"); (3) it alerts the owner's separate address. |

- **Alerts** go to the owner's own address, not squad_1. squad_1 gets reports and replies to
  rule changes only. A missed run still shows up there, inside the normal or fallback report, so nothing is hidden.

**Reason (owner's):** Nobody is awake at 11 pm or 2 am IST to read an alert, so an alert on its
own leaves Day 3 exits and the evening report exposed overnight. Restarting missed jobs and
sending a fallback report protects both the three-day rule and Karthik's daily report.

**Rejected**
- An alert to the owner's address only (the first answer). In practice that's "found out the next day".
- Switching to a backup AI model. The same evidence could get a different verdict.
- Retrying on a suspicious price, or buying on a run that's late
- Letting a duplicate run go ahead and relying on duplicate checks

**Strongest challenge raised:** an alert at night changes nothing before morning. A dead scheduler
on Day 2 means the `cls` exit is never queued, and the evening report never goes. The owner made the outside check act.

**What this means for the build**
- The outside check must run **somewhere other than** the main scheduler, or both die together. To be chosen in D14.
- The deadline for the fallback report gets fixed with the report design, before 8:00 pm IST.

**What would prove this wrong**
- Any Day 3 exit missed, or any evening without a report to squad_1
- Restarts cause a duplicate order. That would mean the run lock failed.

---

## D13. How is the portfolio valued on the last day if something is still unsold?

**Decided:** 16 Dec 2026. First answer: no buys on Friday. **Changed on 16 Dec 2026 (owner)** to allow Friday buys
up to a cutoff, and the owner kept the 2:00 pm cutoff after the challenge.

**Decision**
- **New buys are allowed through Friday 18 December 2026, up to 2:00 pm New York time** (12:30 am IST on 19 Dec).
  After 2:00 pm on Friday, there are no new buys. A buy order still waiting can fill until the
  15-minute cancel (D7), so at the latest by about 2:15 pm.
- **On Friday 18 December, a `cls` sell goes in for every open position**, before the 3:50 pm New York time
  cutoff. Exits because the reason broke (D8) can still happen earlier in the day. A Friday buy is
  sold the same day, which is within the three-day rule.
- **If `cls` doesn't work on paper** (tested in build step 6), every open position gets a regular-hours
  market sell at 3:30 pm New York time (2:00 am IST), retried at each run, with the outside check
  from D12 watching. Positions are whole shares (D7), so there's no fractional remainder.
- **Final value = Alpaca's own reported account value at the 18 December close** (4:00 pm New
  York time, 2:30 am IST on 19 December). Any small difference from our own IEX-based figures is
  noted in the report and never overrides Alpaca's number.

**Reason (owner's):** Only two US sessions are left. If Thursday goes on testing, Friday is the only full
live day, so blocking Friday buys could mean almost no trades at all. A same-day hold on Friday is still within
"three trading days". The 2:00 pm cutoff keeps orders from going in right before the close.
Closing everything at the close leaves nothing open after the pilot, and Alpaca's value matches what the graders read.

**Rejected**
- No buys on Friday (the first answer): with code only starting on the 16th, it risks zero trades
- A noon cutoff on Friday: offered as a way to drop the weakest late trades, and not taken
- Valuing open positions at the closing price and letting them run to Day 3 after the window
- Our own IEX-based total as the final value

**Strongest challenge raised (kept anyway)**
- A buy at 2:00 pm is held for less than two hours. The news came out the previous evening or earlier, so the
  market has had all morning to react.
- The trade pays the 0.5% buffer and the spread on the way in and out.
- It gets no time for the news to play out, which D8 assumes.
- It can look like padding the trade count.
- With the 3:30 pm fallback, a late buy is held for about 75–90 minutes.

**Build plan, settled with this change:** the dress rehearsal is shortened, not skipped. The plan is:
1. A fast end-to-end dry run with orders off, plus replayed test runs.
2. One approved test order, and the `cls` test.
3. Live paper trading for the rest of Thursday 17 and all of Friday 18.

The owner accepts finishing below 20 trades rather than having zero real paper trades.

**What would prove this wrong**
- Trades opened after about noon on Friday lose more often, or lose more after costs, than earlier trades.
- Graders read the late Friday trades as weak reasons.

**Source note:** the owner cited a third-party blog (jorgai.com) for the `cls` whole-share rule.
It was checked against docs.alpaca.markets on 16 Dec (Appendix A). Whole shares are supported, but working on paper isn't confirmed.

---


**Owner, 16 Dec 2026 (window and close mechanics).** Course submission: **today, Wednesday 16 December 2026**. The
pilot keeps running on its own until **Friday 18 December, 4:00 pm ET (2:30 am IST Saturday)**, or a longer window if
Mihirr confirms one. Day 3 closes are queued as closing-auction (`cls`) orders on the **first run of Day 3**, so a late
run near the close can't miss them. `CLS_MODE=auto`: if Alpaca paper refuses `cls`, the ledger records it and every
later Day 3 exit is a market sell from **3:30 pm ET**, retried on each run until the position is flat. Reports for
Mon 14, Tue 15 and Wed daytime were not sent: that was the build window. Expect a handful of well-supported trades,
not 20.

## D14. Where it runs, where records live, which email service, which AI model

**Decided:** 16 Dec 2026. The owner kept all four choices after the challenge.

**Decision**
- **Runs on:** Vercel Pro ($20 a month). It hosts the dashboard and the scheduled job: Vercel Schedules, a private
  `function` target, timezone `America/New_York`, 1-minute jitter.
- **Outside check:** GitHub Actions, run off the hour (for example at :07, :22, :37 and :52). It restarts missed
  jobs, sends the fallback report to squad_1 and alerts the owner (D12).
- **Records:** Neon, free plan.
- **Email:** Resend, which sends the reports and receives Karthik's emails. It returns SPF, DKIM and DMARC
  pass/fail for each email it receives.
- **AI model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`) for both the Advocate and the Challenger.

**Reason (owner's):** One platform for the dashboard and the job, so settings and secrets aren't split across two.
Timing in New York time to within about a minute, because the entry window, the 15-minute cancel and the
Day 3 exit all run on the US market clock. Neon doesn't pause a project after a week idle and wakes in
milliseconds. Resend gives a clear pass or fail on the three email checks, so we don't have to parse raw
headers. Sonnet on both sides keeps the argument even, at a cost that's small on Karthik's daily line.

**Rejected**
- Railway Hobby plus Vercel's free plan: two platforms, UTC only, at most every 5 minutes, can drift
- Vercel's free plan alone: 15-minute jitter
- Supabase free: pauses projects after a week idle
- Gmail API: you have to parse the raw message to read the authentication results
- Haiku 5.5: cheaper, but weaker arguments
- A different, stronger model for the Challenger (Opus 5.5): suggested so the Challenger doesn't share the
  Advocate's blind spots, and not taken

**Strongest challenge raised (all four kept)**
- *Vercel:* the scheduled function isn't retried when a run fails, runs can overlap, missed runs fire
  in a burst after an outage, there's a 300-second limit per run, and Schedules is in public beta.
- *Resend:* 100 sends a day, and every reply to a grader's email counts toward that limit. The system's
  address (a domain we verify, or a resend.app address) isn't chosen yet.
- *Sonnet on both sides:* the same model shares the same blind spots, so rubric question 5 measures the
  model arguing with itself. The cost estimate of $0.05 per case left out thinking tokens and
  re-reading the news on stocks we hold.

**What this means for the build**
- Every run is idempotent:
  - The run lock from D12 applies.
  - Each run records its `executionId` and skips one it has already seen.
  - If `scheduledAt` is more than 30 minutes old, the run places no buys.
- Each run has a cap on how many cases it handles, so it finishes inside 300 seconds.
- Email:
  - Count sends per day.
  - Reports and the fallback report come before replies when the 100-a-day limit gets close.
  - Over the limit, replies are logged but not sent.
- AI:
  - Log the real token use for each call, and show the real cost on Karthik's daily line.
  - Turn on the server-side refusal fallback, so a refusal doesn't silently drop a case.
- The secrets the outside check needs go into GitHub's secret settings. The owner pastes them in.

**What would prove this wrong**
- A scheduled run is missed or runs late during market hours, and the outside check is what saves it.
- Replies are held back, or a report is late, because of the 100-a-day limit.
- On the 10-item rubric test, the Challenger seldom finds what an independent reviewer finds.
- The real AI cost per day is several times the estimate.

---


**Owner, 16 Dec 2026 (running on Vercel Hobby until Pro is bought).** Vercel Hobby schedules run at most every
15 minutes, with up to 15 minutes of drift. So a GitHub Actions workflow (`ops/pilot-watchdog.yml`) calls the system
every 10 minutes, off the hour (`7,17,…,57`), from 13:00 to 22:59 UTC on weekdays. On Hobby it is the main trigger; on
Pro it becomes the watchdog and fallback reporter. Both callers use a bearer secret; the run lock and execution ids
stop double runs. A run counts as late (no new buys) only if the gap since the previous run passes 45 minutes on
Hobby, or 30 on Pro. SEC requests identify as `AnchorlineCapital squad_1@pg27.mesaschool.co`, at most 5 a second,
with backoff on 429/503 and cached lookups. After every run with orders on, the ledger is reconciled with Alpaca
(cash, shares, equity); any difference above $0.00 is recorded as an audit flag.

## Appendix A. Facts checked in official docs (16 Dec 2026)

Each fact was read on the vendor's official pages. Where a page didn't say, it says "not found".

**Alpaca** (docs.alpaca.markets)
- **`cls` (market-on-close):**
  - Refused if sent from 3:50 pm to 7:00 pm New York time. Sent after 7:00 pm, it waits for the next day's closing auction.
  - Not allowed for fractional shares.
  - For whole shares it's marked "Yes\*", and the asterisk says **"contact sales"**.
  - **Whether it works in paper trading: not found.** So the queued exit in D7/D13 is **not confirmed**. It must be tested in build step 6, with a fallback ready (see below).
- **Paper data:** paper accounts get IEX data only. On the free plan, the full-market (SIP) feed is 15 minutes delayed.
- **Paper fills:** fills come at the best quote once an order becomes marketable. Order size isn't checked against available liquidity. About 10% of eligible orders get a random partial fill. Slippage isn't simulated.
- **Short selling can be switched off.** Setting `no_shorting: true` (PATCH /v2/account/configurations) puts the account in buy-only mode. This must be set before going live, as protection for D5/D7.
- **Rate limit:** 200 requests per minute per account.
- **News API:**
  - Fields include headline, created_at, summary, symbols, source and `url`. The `url` **can be null**, so D2's link rule must check it.
  - Older docs name Benzinga as the source. The current reference doesn't, so the source label is to be checked on real items.
  - A free-plan news quota: not found.
- **Paper address:** `https://paper-api.alpaca.markets`.

**Fallback if paper doesn't support `cls`:** a market sell on Day 3 at a fixed time (for
example 3:30 pm New York time), retried at each run until it's filled. The outside check (D12)
watches for it. This puts back the "late run" risk that `cls` was meant to remove, so the D12 watchdog becomes essential.

**Hosting, database, email:** see the D14 options.


## Appendix C. Owner sign-off, 16 Dec 2026

**Pilot and grading:**
- Submission: Wed 16 Dec 2026.
- Live window: Wed 16 to Fri 18 Dec, closing 4:00 pm ET (2:30 am IST, 19 Dec).
- Friday buy cutoff: 2:00 pm ET (12:30 am IST). Everything still open is sold at Friday's close.
- Capital: $100,000 paper on Alpaca, `no_shorting` on, 10% cash floor.
- Volume: a realistic handful of well-supported trades, not a forced 20.
- Instructions and reports: `squad_1@pg27.mesaschool.co`.

**Operations and risk:**
- **Sizing:** 5–8% scaled from a pass at 70/100 or more. 10% hard cap, trim back to 9.5%, and the largest buy is clamped to the cap minus 0.5%.
- **Exits:** sell when verified new facts contradict the reason (thesis break). Otherwise the Day 3 close: `cls` whole shares if paper supports it, else a 3:30 pm ET market sell.
- **Re-entry:** one open position per stock. No same-day re-entry, and a new catalyst after the exit is needed, on a later trading day.
- **Small fills:** every closed case counts, fills under 50% of the plan are labelled, and they update source trust.
- **Email rules:**
  - Bounded number changes and restriction or schedule rules, from `squad_1@pg27.mesaschool.co` only.
  - The email must pass SPF, DKIM and DMARC, or show DMARC "gray" with SPF or DKIM passing.
  - Ambiguous emails are logged and change nothing, and automatic mail gets no reply.
- **Failure and watchdog:** duplicate runs are blocked by a lock. A late run places no new buys. A GitHub Actions check runs at :07, :17, :27, :37, :47 and :57, restarts missed runs, and sends a fallback report to `squad_1@pg27.mesaschool.co`.
- **Final value:** Alpaca's account equity at Friday 18 Dec's close.

**Where the build differs from this sign-off, and why:**
1. **Duplicate runs are blocked by a lock table, not a Postgres advisory lock.** Neon's serverless driver sends each query over HTTP, so an advisory lock would be released the moment the query returns.
2. **"Late" depends on the plan.** It is 30 minutes on Vercel Pro. On Hobby it is a 45-minute gap since the previous run, because Hobby schedules can drift 15 minutes.

**Source trust (replaces the provisional maths, see TRUST.md):**
- Every source starts at 0.50 and is kept between 0.20 and 0.85.
- On each close, the outcome is −1 if the reason broke. Otherwise it is the trade's return divided by 3%, kept between −1 and +1.
- New trust = old trust + 0.05 × outcome, then kept between 0.20 and 0.85.
- Trust is per source (host). It is shown on every case and only breaks ties between cases that pass and compete for the same cash. Size always comes from the rubric score.

**Still open:** Part A of OWNER_WORKSHEET.md asks for one reason per decision in the owner's own words, which this sign-off doesn't replace. Section 12 asks the owner to explain every line without opening the file.

## D15: OpenRouter route for the AI calls
The owner's Anthropic account had no credit on the deadline day, and the owner had an OpenRouter key. If `OPENROUTER_API_KEY` is set, `lib/ai.ts` sends the same prompts to the same model (Sonnet 5.5, `anthropic/claude-sonnet-5.5`, the same $2 / $10 per million tokens) through OpenRouter, with a strict JSON schema. Nothing about the judging changes: the code still checks every quote, and a refusal or unparseable reply still means no case (D12). If the key is not set, the app calls Anthropic directly as before.

## D16: Tracking BCC
One address sends and receives (SYSTEM_EMAIL / INBOUND_ADDRESS). A second address, TRACKING_BCC_EMAIL, is BCC'd on every outgoing email. OpenRouter is not used. D16 also adds a Gemini route for the AI calls (GEMINI_API_KEY); the Anthropic route stays as the fallback. The model changes from Sonnet 5.5 to Gemini, so the cost figures are estimates.
