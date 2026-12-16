import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, assertPaper } from "../lib/config";
import { replay, completedTrades, type Entry } from "../lib/ledger";
import { applyChange, planBuy, quoteFound, rankCases, reentryAllowed, scoreCase, sizePct, trimQty, type Marks } from "../lib/judge";
import { dayN, nyInstant, previousClose } from "../lib/time";
import { isWrong, nextTrust, outcome } from "../lib/trust";

const CAL = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-28"];

const at = (i: number) => `2026-12-16T15:${String(i).padStart(2, "0")}:00.000Z`;
const sampleEntries = (): Entry[] => [
  { id: 1, at: at(0), event: { type: "case_opened", caseId: "c1", symbol: "TRMB", source: "sec.gov", kind: "8-K", url: "https://www.sec.gov/x", headline: "h", publishedAt: "2026-12-15T21:07:54Z", score: 85, scores: {}, sizePct: 6.5, plannedQty: 100, limitPrice: 65, advocate: "", challenger: "", quotes: [], moveSinceNewsPct: 2, trustKey: "sec.gov|8-K" } },
  { id: 2, at: at(1), event: { type: "order_submitted", caseId: "c1", orderId: "o1", side: "buy", qty: 100, orderType: "limit", purpose: "buy", limitPrice: 65 } },
  { id: 3, at: at(2), event: { type: "order_filled", caseId: "c1", orderId: "o1", side: "buy", qty: 40, price: 64.5 } },
  { id: 4, at: at(3), event: { type: "order_canceled", caseId: "c1", orderId: "o1", reason: "15 min" } },
  { id: 5, at: at(4), event: { type: "order_submitted", caseId: "c1", orderId: "o2", side: "sell", qty: 40, orderType: "cls", purpose: "cls" } },
  { id: 6, at: at(5), event: { type: "order_filled", caseId: "c1", orderId: "o2", side: "sell", qty: 40, price: 66 } },
  { id: 7, at: at(6), event: { type: "case_closed", caseId: "c1", exitReason: "day3", pnl: 60, returnPct: 2.33, marketReturnPct: 0.5 } },
  { id: 8, at: at(7), event: { type: "trust_updated", trustKey: "sec.gov|8-K", caseId: "c1", wrong: false } },
];

describe("ledger (step 3)", () => {
  it("same entries always give the same portfolio, in any input order", () => {
    const a = replay(sampleEntries());
    const b = replay([...sampleEntries()].reverse());
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
    expect(a.cash).toBeCloseTo(100_000 + 40 * (66 - 64.5), 6);
    expect(a.positions).toEqual({});
  });

  it("counts a 40% fill as a completed small-fill trade (D10)", () => {
    const p = replay(sampleEntries());
    expect(completedTrades(p)).toEqual({ count: 1, smallFills: 1 });
  });

  it("a correction replaces an entry without editing it", () => {
    const e = sampleEntries();
    e.push({ id: 9, at: at(8), event: { type: "correction", corrects: 6, note: "fill price was 65.9", replacement: { type: "order_filled", caseId: "c1", orderId: "o2", side: "sell", qty: 40, price: 65.9 } } });
    const p = replay(e);
    expect(p.cash).toBeCloseTo(100_000 + 40 * (65.9 - 64.5), 6);
    expect(e[5].event).toMatchObject({ price: 66 }); // original still there
  });
});

describe("rubric and Judge (step 4)", () => {
  const src = "Trimble agreed to sell the unit for a combined $2.2 billion in cash, subject to certain closing adjustments.";
  const marks = (over: Partial<Marks> = {}): Marks => ({
    source: { level: 10 },
    attribution: { level: 10, quote: "Trimble agreed to sell the unit" },
    consistency: { level: 10 },
    freshness: { level: 10 },
    materiality: { level: 10, quote: "a combined $2.2 billion in cash" },
    specificity: { level: 10, quote: "$2.2 billion in cash" },
    direction: { level: 5, quote: "subject to certain closing adjustments" },
    challenger: { level: 5, quote: "subject to certain closing adjustments" },
    entry: { level: 10 },
    ruleFit: { level: 10 },
    ...over,
  });

  it("scores out of 100", () => {
    expect(scoreCase(marks(), src).total).toBe(90);
  });

  it("an AI mark without a word-for-word quote counts 0", () => {
    const r = scoreCase(marks({ materiality: { level: 10, quote: "a huge transformational deal" } }), src);
    expect(r.points.materiality).toBe(0);
  });

  it("any gate at 0 fails the case", () => {
    expect(scoreCase(marks({ freshness: { level: 0 } }), src).failedGates).toEqual(["freshness"]);
    expect(scoreCase(marks({ attribution: { level: 10, quote: "made up words here" } }), src).failedGates).toEqual(["attribution"]);
  });

  it("quote matching ignores spacing and curly quotes", () => {
    expect(quoteFound("combined  $2.2 billion\nin cash", src)).toBe(true);
  });

  it("sizes 5% at the pass mark and 8% at the top (D6)", () => {
    expect(sizePct(69, DEFAULT_RULES)).toBe(0);
    expect(sizePct(70, DEFAULT_RULES)).toBe(5);
    expect(sizePct(85, DEFAULT_RULES)).toBeCloseTo(6.5);
    expect(sizePct(100, DEFAULT_RULES)).toBe(8);
  });

  it("never sizes above cap - 0.5% (D11)", () => {
    expect(sizePct(100, { ...DEFAULT_RULES, capPct: 6 })).toBe(5.5);
  });

  it("keeps 10% cash and buys whole shares (D6, D7)", () => {
    const b = planBuy({ sizePct: 8, equity: 100_000, cash: 12_000, pendingBuyCash: 0, lastPrice: 100, limitBufferPct: 0.5, rules: DEFAULT_RULES, heldSymbols: [], symbol: "X" });
    expect(b.limitPrice).toBe(100.5);
    expect(b.qty).toBe(19); // (12000 - 10000) / 100.5
    expect(b.ok).toBe(false); // 19 of 79 planned shares is a crumb, not a position
    const full = planBuy({ sizePct: 8, equity: 100_000, cash: 18_000, pendingBuyCash: 0, lastPrice: 100, limitBufferPct: 0.5, rules: DEFAULT_RULES, heldSymbols: [], symbol: "X" });
    expect(full.qty).toBe(79);
    expect(full.ok).toBe(true);
  });

  it("two good cases, cash for one: the second is refused (section 10)", () => {
    const ranked = rankCases([{ score: 75, publishedAt: "a" }, { score: 90, publishedAt: "b" }]);
    expect(ranked[0].score).toBe(90);
    const first = planBuy({ sizePct: 8, equity: 100_000, cash: 18_100, pendingBuyCash: 0, lastPrice: 100, limitBufferPct: 0.5, rules: DEFAULT_RULES, heldSymbols: [], symbol: "A" });
    const second = planBuy({ sizePct: 5, equity: 100_000, cash: 18_100, pendingBuyCash: first.qty * first.limitPrice, lastPrice: 100, limitBufferPct: 0.5, rules: DEFAULT_RULES, heldSymbols: [], symbol: "B" });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
  });

  it("refuses a second position in a held stock (D9)", () => {
    const b = planBuy({ sizePct: 5, equity: 100_000, cash: 50_000, pendingBuyCash: 0, lastPrice: 10, limitBufferPct: 0.5, rules: DEFAULT_RULES, heldSymbols: ["X"], symbol: "X" });
    expect(b.ok).toBe(false);
  });

  it("trims back to 9.5% only when above 10% (D6)", () => {
    expect(trimQty(100, 100, 100_000, DEFAULT_RULES)).toBe(0);
    expect(trimQty(110, 100, 100_000, DEFAULT_RULES)).toBe(15);
  });

  it("re-entry: not the same day, and only on news after the exit (D9)", () => {
    const exit = new Date("2026-12-16T18:00:00Z");
    expect(reentryAllowed({ lastExitAt: exit, lastExitDate: "2026-12-16", today: "2026-12-16", publishedAt: new Date("2026-12-16T19:00:00Z") })).toBe(false);
    expect(reentryAllowed({ lastExitAt: exit, lastExitDate: "2026-12-16", today: "2026-12-17", publishedAt: new Date("2026-12-16T10:00:00Z") })).toBe(false);
    expect(reentryAllowed({ lastExitAt: exit, lastExitDate: "2026-12-16", today: "2026-12-17", publishedAt: new Date("2026-12-16T22:00:00Z") })).toBe(true);
  });
});

describe("email rule changes (D11)", () => {
  it("can lower the cap and pulls the largest size under the trim line", () => {
    const r = applyChange(DEFAULT_RULES, { kind: "number", field: "capPct", value: 7 });
    expect(r.ok && r.rules.capPct).toBe(7);
    expect(r.ok && r.rules.maxSizePct).toBe(6.5);
    expect(r.ok && r.rules.version).toBe(2);
  });
  it("can never raise the cap past 10% or the hold past 3 days", () => {
    expect(applyChange(DEFAULT_RULES, { kind: "number", field: "capPct", value: 15 }).ok).toBe(false);
    expect(applyChange(DEFAULT_RULES, { kind: "number", field: "maxHoldDays", value: 5 }).ok).toBe(false);
  });
  it("can only move the exit and the report earlier", () => {
    expect(applyChange(DEFAULT_RULES, { kind: "exit_by", value: "2026-12-21" }).ok).toBe(false);
    expect(applyChange(DEFAULT_RULES, { kind: "exit_by", value: "2026-12-17" }).ok).toBe(true);
    expect(applyChange(DEFAULT_RULES, { kind: "report_time_ist", value: "20:30" }).ok).toBe(false);
  });
});

describe("clock (D3, D7, holidays)", () => {
  it("previous close before Wednesday's open is Tuesday 4 pm ET", () => {
    const now = nyInstant("2026-12-16", "09:45");
    expect(previousClose(now, CAL).toISOString()).toBe("2026-12-15T21:00:00.000Z");
  });
  it("Day 3 skips the Christmas holiday", () => {
    expect(dayN("2026-12-16", 3, CAL)).toBe("2026-12-18");
    expect(dayN("2026-12-23", 3, CAL)).toBe("2026-12-28"); // 25 Dec closed, weekend skipped
  });
});

describe("trust (section 7, owner's formula)", () => {
  it("starts equal and moves by 0.05 x outcome, clipped to [0.20, 0.85]", () => {
    expect(outcome(0.015, false)).toBeCloseTo(0.5); // +1.5% is half a full move
    expect(outcome(0.09, false)).toBe(1); // capped
    expect(outcome(0.05, true)).toBe(-1); // reason broke beats a gain
    expect(nextTrust(0.5, 1)).toBe(0.55);
    expect(nextTrust(0.84, 1)).toBe(0.85);
    expect(nextTrust(0.22, -1)).toBe(0.2);
    expect(isWrong(-2, -3)).toBe(false);
  });
  it("replays per source, keeping old host|kind keys under the host", () => {
    const p = replay([
      { id: 1, at: at(0), event: { type: "trust_updated", trustKey: "sec.gov|8-K", caseId: "a", wrong: false, outcome: 0.5 } },
      { id: 2, at: at(1), event: { type: "trust_updated", trustKey: "sec.gov|earnings", caseId: "b", wrong: true, outcome: -1 } },
    ] as Entry[]);
    expect(p.trust["sec.gov"]).toMatchObject({ closed: 2, wrong: 1, score: 0.475 });
  });
  it("uses trust only to break a tie", () => {
    const r = rankCases([{ score: 80, publishedAt: "a", trust: 0.4 }, { score: 80, publishedAt: "b", trust: 0.6 }, { score: 85, publishedAt: "c", trust: 0.2 }]);
    expect(r.map((x) => x.publishedAt)).toEqual(["c", "b", "a"]);
  });
});

describe("safety (section 11)", () => {
  it("refuses any broker address except Alpaca paper", () => {
    expect(() => assertPaper("https://api.alpaca.markets")).toThrow();
    expect(assertPaper("https://paper-api.alpaca.markets/")).toBe("https://paper-api.alpaca.markets");
  });
});
