// Source trust (section 7), owner's formula of 16 Dec 2026 (TRUST.md):
// - Every source starts at T0 = 0.50 and stays within [0.20, 0.85].
// - On each close (small fills included): outcome O = -1 if the case closed because its reason
//   broke, otherwise O = clip(r / 0.03, -1, +1), where r is the trade's return.
// - T_new = clip(T_old + 0.05 * O, 0.20, 0.85).
// - Trust never sizes a trade and never blocks one: it breaks ties between cases that pass,
//   when they compete for the same cash.

export const T0 = 0.5;
export const T_MIN = 0.2;
export const T_MAX = 0.85;
export const STEP = 0.05;
export const FULL_MOVE = 0.03;

const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** r is a fraction (0.02 = +2%). */
export function outcome(r: number, thesisBreak: boolean): number {
  return thesisBreak ? -1 : clip(r / FULL_MOVE, -1, 1);
}

export function nextTrust(old: number, o: number): number {
  return Math.round(clip(old + STEP * o, T_MIN, T_MAX) * 10000) / 10000;
}

/** Trust is per source (the host), e.g. "sec.gov". Older keys "host|kind" map to the host. */
export const sourceOf = (trustKey: string) => trustKey.split("|")[0];

export type TrustRecord = { score: number; closed: number; wrong: number; lastOutcome: number | null };
export const fresh = (): TrustRecord => ({ score: T0, closed: 0, wrong: 0, lastOutcome: null });

/** For the record only: did the stock do worse than the market (SPY) over the hold? */
export function isWrong(returnPct: number, marketReturnPct: number | null): boolean {
  return marketReturnPct === null ? returnPct < 0 : returnPct < marketReturnPct;
}
