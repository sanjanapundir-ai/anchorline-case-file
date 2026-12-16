// Source trust (section 7). Provisional rules, see TRUST.md:
// - Trust is tracked per source AND kind of news, e.g. "sec.gov|8-K" (D2: trust is about the kind).
// - Every key starts equal: 1 win, 1 loss of "imaginary" evidence, so trust = 0.50.
// - "Wrong" = the stock did worse than the market (SPY) over the same hold.
// - Trust only changes decisions after MIN_CLOSED closed cases.
// - Below SUSPEND_BELOW, that source+kind can't open new cases. It earns trust back as
//   cases already open close well; nothing is ever deleted.

export const MIN_CLOSED = 3;
export const SUSPEND_BELOW = 0.35;

export function trustScore(closed: number, wrong: number): number {
  const right = closed - wrong;
  return (right + 1) / (closed + 2);
}

export function isWrong(returnPct: number, marketReturnPct: number | null): boolean {
  // If the market figure is missing, fall back to "the stock fell".
  return marketReturnPct === null ? returnPct < 0 : returnPct < marketReturnPct;
}

export function trustStatus(t: { closed: number; wrong: number } | undefined) {
  const closed = t?.closed ?? 0;
  const wrong = t?.wrong ?? 0;
  const score = trustScore(closed, wrong);
  const active = closed >= MIN_CLOSED;
  return { score, closed, wrong, active, suspended: active && score < SUSPEND_BELOW };
}
