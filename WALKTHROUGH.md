# Build step 2: one real news item through every stage, by hand

**Item:** Trimble Inc. (Nasdaq: TRMB), SEC Form 8-K, Items 1.01, 7.01 and 9.01.
**Press release (Exhibit 99.1):** https://www.sec.gov/Archives/edgar/data/0000864749/000086474926000125/trimbletodivesttlpressrele.htm
**Filing index:** https://www.sec.gov/Archives/edgar/data/864749/000086474926000125/0000864749-26-000125-index.html
**Checked:** 16 Dec 2026. Both pages open without a login. Prices are not filled in: they come from IEX at the open, 8:00 pm IST tonight.

---

## 1. Clerk (code)

| Check | Result |
|---|---|
| Kind of news (D1) | 8-K: a company filing. Allowed. |
| Link opens (D2) | Yes, sec.gov, primary source |
| Time | EDGAR shows "Accepted: 2026-12-15 16:07:54". EDGAR uses Eastern Time, so this is **4:07:54 pm ET Tue 15 Dec** (2:37 am IST Wed). |
| After the previous close? (D3) | For tonight's session the previous close is Tue 15 Dec at 4:00:00 pm ET. 4:07:54 pm is after it, so **yes, it's new**. |
| One stock? | Yes, Trimble only |
| Duplicate? | FreightWaves covers the same event. The Clerk keeps the primary sec.gov copy and uses FreightWaves only as the second source. |

## 2. Advocate (AI): quotes from the filing

- "for a combined $2.2 billion in cash, subject to certain closing adjustments."
- "The transactions will provide Trimble with expected net after-tax cash proceeds of approximately $2.1 billion."
- "Board authorizes new $1.7 billion share repurchase program to return capital to shareholders"
- "the T&L businesses generated approximately $545 million of revenue and approximately $139 million of EBITDA"

**Case for buying:** Trimble sells a lower-growth segment for $2.2B in cash and uses the money for a new $1.7B buyback. Against a market value of about $11.8B (StockAnalysis, 15 Dec), the sale is about 19% and the buyback about 14%. Both are large for a company this size.

## 3. Challenger (AI, separate call)

- "expecting them to close in the first half of 2027, subject to customary closing conditions, including regulatory approvals." The sale isn't final. It needs regulators and won't close for months.
- The buyback is an authorization **of up to** $1.7B, with capital returned "no later than the end of 2028". It's permission, not a purchase.
- Trimble is the **seller**. It gives up about $545M of revenue.
- **Already in the price?** CNBC reported TRMB "almost 2%" higher after hours on 15 Dec. This is not verified against market data. The Challenger would be given the real move at the open as a number (D3).
- **Verdict: weakened.** The case still holds, but its main gains are conditional and in the future.

**Second source (D4):** FreightWaves's numbers match the filing exactly ($2.2B, $1.7B, $545M, $139M, first half of 2027). An Axios search snippet says "up to $2.2B" where the filing says "a combined $2.2 billion". That is the same number with looser wording, **not a factual clash**, so it doesn't block the case.

## 4. Judge (code): the provisional 10-dimension rubric (REVIEW item 1)

| Dimension | Weight | Level | Points | Why |
|---|---|---|---|---|
| Source and link (gate) | 10 | 10 | 10 | sec.gov, opens |
| Direct company (gate) | 10 | 10 | 10 | Trimble is the subject |
| Factual consistency (gate) | 10 | 10 | 10 | No clash (above) |
| After the previous close (gate) | 10 | 10 | 10 | 4:07:54 pm ET is after the 4:00 pm close |
| Materiality | 15 | 10 | 15 | A divestiture plus a buyback, each above 10% of market value |
| Specificity | 10 | 10 | 10 | $2.2B, $2.1B, $1.7B |
| Positive for holders | 10 | 5 | 5 | Positive, with conditions and "up to" |
| Survived the Challenger | 10 | 5 | 5 | Weakened |
| Quote and spread | 10 | (10) | (10) | Checked at the open. TRMB normally trades with a tight spread. |
| Rule fit | 5 | 10 | 5 | Not held, cash available, not banned |
| **Total** | 100 | | **90** | Passes the 70 pass mark, with all gates passing |

**Same case under section 6's five questions:**
- Real: 2 (the company's own filing)
- New: 2
- Matters: 2 (about 19% of market value)
- Firm: **1** (agreed, with conditions)
- Survived the Challenger: 1

That makes **8/10**. Both rubrics pass it, and both mark the same weakness: the deal isn't final.

**Size (D6):** 5% + 3% × (90 − 70) / (100 − 70) = **7.0%**, about $7,000 on $100,000. That's under the 9.5% trim line.

**Shares (D7):** whole shares = floor($7,000 / (last IEX price × 1.005)). The limit order is good for the day and is cancelled at 15 minutes if unfilled.

**Cash (D6):** cash stays above the 10% floor.

## 5. Broker (code)

| Step | When (tonight, Wed 16 Dec) |
|---|---|
| Limit buy at last price + 0.5%, time in force "day" | After 9:30 am ET (8:00 pm IST), on the first run that has the case |
| Cancel the unfilled remainder | 15 minutes later |
| Day 1 / Day 3 | Day 1 = Wed 16. Day 3 = **Fri 18**, which is also the final close (D13). |
| Exit | `cls` sell queued on Fri 18 before 3:50 pm ET (2:20 am IST Sat). If paper refuses `cls`, a market sell at 3:30 pm ET instead. |
| Earlier exit (D8) | Only if a new filing or official news **breaks** the reason, for example the sale is terminated or a regulator blocks it. A price fall alone doesn't count. |

## 6. Archivist (code)

On the close, record:
- **Profit and return:** P&L and the return from buy to sell.
- **Market comparison:** SPY's return over the same span.
- **Trust:** update `sec.gov, 8-K`. Trust is "wrong" only if TRMB did worse than SPY. It moves from 0.50 to 0.67 if right, or to 0.33 if wrong, but it counts for nothing until 3 cases have closed (TRUST.md).

## What this walkthrough taught us (for the owner)

1. **This would have been a trade tonight** if the system were live: a 7% position on a real, primary, after-close filing.
2. **A divestiture is a judgment call under D1.** D1 lists "big contracts, mergers, buybacks". The buyback fits. Selling a segment is less clearly "good news". The rubric passed it anyway, scoring "positive for holders" at 5, not 10. Is that what the owner wants?
3. **Section 6's "Is it firm?" question is the honest one here.** The 10-dimension rubric has no separate firmness test, so a conditional deal only loses 5 points under "positive for holders".
4. **Times on EDGAR have no timezone printed.** The Clerk reads the Atom feed's `updated` field, which carries an offset, and doesn't parse the index page.
