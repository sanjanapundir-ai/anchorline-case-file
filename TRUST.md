# Source trust: equal-start maths (section 7)

**Status:** this is a proposal, and it's what the code runs today (`lib/trust.ts`). The owner confirms or changes the four choices marked **Owner decides**.

## The rules

1. **What trust is about:** a source *and* the kind of news, for example `sec.gov, 8-K` or `fda.gov, regulator`. This follows D2: trust is about the kind of news, so a Form 4 from EDGAR has its own record. **Owner decides:** per kind as well, or per source only?
2. **Equal start:** every key begins as if it had one right and one wrong case.
   `trust = (right + 1) / (closed + 2)`, so the start is **0.50** for everyone.
3. **What "wrong" means:** the stock did **worse than the market** (SPY) over the same hold, from buy to sell. If the market figure is missing, a fall counts as wrong. **Owner decides:** against the market, or a plain fall?
4. **When trust starts to count:** only after **3 closed cases** for that key. Before then it's recorded and shown, but changes nothing. **Owner decides:** 3?
5. **What low trust does:** at 3 or more closed cases and trust **below 0.35**, that source and kind of news is **paused**: it can't open new cases. It never changes a score or a size. That avoids paying for the same evidence twice, which D2 warned about. **Owner decides:** pause only, or also lower the size?
6. **Earning trust back:** nothing is deleted. A paused key's trust goes back up if cases that were already open close well, and the pause lifts as soon as trust is 0.35 or higher.

## Three made-up trades on one key, `globenewswire.com, release`

| Trade | Stock | Market (SPY) | Right or wrong? | Closed | Wrong | Trust = (right+1)/(closed+2) | Counts yet? |
|---|---|---|---|---|---|---|---|
| Start | — | — | — | 0 | 0 | (0+1)/(0+2) = **0.50** | no |
| A | −2.0% | −3.0% | right: the stock fell but beat the market | 1 | 0 | (1+1)/(1+2) = **0.67** | no |
| B | +1.0% | +1.5% | **wrong**: it rose but lagged the market | 2 | 1 | (1+1)/(2+2) = **0.50** | no |
| C | −4.0% | +0.2% | **wrong** | 3 | 2 | (1+1)/(3+2) = **0.40** | yes, 0.40 ≥ 0.35, still active |

A fourth wrong trade would give (1+1)/(4+2) = **0.33**. That's below 0.35, so new releases from this wire would be paused.
A right trade instead would give (2+1)/(4+2) = **0.50**.

**Honest expectation for this pilot:** with two or three trading days and holds of three days at most, few keys will reach 3 closed cases. Trust will be **updated** on every close, which meets the section 12 check, but it will rarely **act**.
