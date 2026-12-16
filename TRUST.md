# Source trust: equal start (section 7)

**Status:** the owner's formula, signed off on 16 Dec 2026 (DECISIONS.md, Appendix C). The code is in `lib/trust.ts`, and the tests are in `tests/core.test.ts`.

## The rules

1. **What trust is about:** the source's host, for example `sec.gov`, `prnewswire.com` or `fda.gov`.
2. **Equal start:** every source begins at **T0 = 0.50**.
3. **Range:** trust is always kept between **0.20 and 0.85**. No source is locked out and none is trusted blindly.
4. **Update on every close, small fills included:**
   - return r = (exit price − entry price) / entry price
   - outcome O = **−1** if the case closed because its reason broke (D8)
   - otherwise O = clip(r / 0.03, −1, +1), so a ±3% move is a full step
   - **T_new = clip(T_old + 0.05 × O, 0.20, 0.85)**
5. **What trust does:** it is shown on every case. When two cases pass the 70/100 mark with the **same score** and compete for the same cash, the more trusted source goes first, and after that the earlier news. Trust **never** changes a score or a size, and never blocks a case.

## Three made-up trades on `prnewswire.com`

| Trade | Return r | Reason broke? | O | Trust |
|---|---|---|---|---|
| Start | — | — | — | **0.50** |
| A | +1.5% | no | +1.5 / 3 = **+0.50** | 0.50 + 0.05 × 0.5 = **0.525** |
| B | +4.0% | no | clip(1.33) = **+1.00** | 0.525 + 0.05 = **0.575** |
| C | +0.8% | **yes** (new filing contradicts the deal) | **−1.00** | 0.575 − 0.05 = **0.525** |

Trade C shows the rule: a trade that ended in a small gain still counts as a full loss of trust if its reason broke.

## What to expect in this pilot

With two or three sessions and holds of three days at most, each source sees few closes. So trust moves by at most a few steps of 0.05. It will be **updated** on every close, which meets section 12, but it will rarely **decide** anything.
