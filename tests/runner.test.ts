// Section 10 failure scenarios, run against the real runner with Alpaca, Neon, the AI and the
// Clerk replaced by in-memory fakes. Nothing here touches the network.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Entry, LedgerEvent } from "../lib/ledger";

const state = vi.hoisted(() => ({
  entries: [] as { id: number; at: string; event: unknown }[],
  seenExec: new Set<string>(),
  lockHeld: false,
  calls: [] as string[],
  orderStatus: {} as Record<string, { status: string; filled_qty: string }>,
  fills: [] as { id: string; order_id: string; symbol: string; side: "buy" | "sell"; qty: string; price: string; transaction_time: string }[],
  account: { equity: "100000", cash: "100000", buying_power: "100000", status: "ACTIVE", last_equity: "100000" },
  positions: [] as { symbol: string; qty: string; market_value: string }[],
  now: new Date(),
}));

vi.mock("../lib/db", () => ({
  dbConfigured: () => true,
  migrate: async () => {},
  append: async (event: unknown) => {
    const id = state.entries.length + 1;
    state.entries.push({ id, at: state.now.toISOString(), event });
    return id;
  },
  allEntries: async () => state.entries.map((e) => ({ ...e })),
  currentRules: async () => (await import("../lib/config")).DEFAULT_RULES,
  takeLock: async () => {
    if (state.lockHeld) return false;
    state.lockHeld = true;
    return true;
  },
  releaseLock: async () => {
    state.lockHeld = false;
  },
  firstTimeExecution: async (id: string) => {
    if (state.seenExec.has(id)) return false;
    state.seenExec.add(id);
    return true;
  },
  newsSeen: async () => false,
  getCache: async () => null,
  lockHeld: async () => state.lockHeld,
  putCache: async () => {},
}));

vi.mock("../lib/broker", () => ({
  account: async () => state.account,
  positions: async () => state.positions,
  setNoShorting: async () => state.calls.push("no_shorting"),
  calendar: async () => ["2026-12-11", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21"],
  getOrder: async (id: string) => ({ id, ...(state.orderStatus[id] ?? { status: "new", filled_qty: "0" }) }),
  cancelOrder: async (id: string) => state.calls.push(`cancel ${id}`),
  fills: async () => state.fills,
  closeSell: async (symbol: string, qty: number) => {
    state.calls.push(`cls ${symbol} ${qty}`);
    return { id: `cls-${symbol}` };
  },
  marketSell: async (symbol: string, qty: number) => {
    state.calls.push(`market ${symbol} ${qty}`);
    return { id: `mkt-${symbol}-${state.calls.length}` };
  },
  limitBuy: async () => {
    state.calls.push("buy");
    return { id: "buy-x" };
  },
  quote: async () => ({ bid: 99.9, ask: 100.1, last: 100 }),
  moveSince: async () => 0,
  priceAt: async () => 100,
  news: async () => [],
}));

vi.mock("../lib/clerk", () => ({
  collect: async () => {
    state.calls.push("collect");
    return [];
  },
  openEvidence: async () => ({ opens: false, text: "", url: null, via: "none" }),
  openLink: async () => ({ opens: false, text: "" }),
  htmlToText: (s: string) => s,
}));

vi.mock("../lib/ai", () => ({ advocate: vi.fn(), challenger: vi.fn(), exitCheck: vi.fn() }));

import { compareWithAlpaca, isLate, runOnce } from "../lib/runner";
import { replay } from "../lib/ledger";
import { isGenuine } from "../lib/email";

const seed = (at: string, event: LedgerEvent) => state.entries.push({ id: state.entries.length + 1, at, event });
const opened = (caseId: string, symbol: string): LedgerEvent => ({
  type: "case_opened", caseId, symbol, source: "sec.gov", kind: "8-K", url: "https://www.sec.gov/x", headline: "h", publishedAt: "2026-12-14T12:00:00Z",
  score: 90, scores: {}, sizePct: 7, plannedQty: 70, limitPrice: 100.5, advocate: "a", challenger: "c", quotes: [], moveSinceNewsPct: 0, trustKey: "sec.gov|8-K",
});

beforeEach(() => {
  state.entries = [];
  state.seenExec = new Set();
  state.lockHeld = false;
  state.calls = [];
  state.orderStatus = {};
  state.fills = [];
  state.positions = [];
  state.account = { equity: "100000", cash: "100000", buying_power: "100000", status: "ACTIVE", last_equity: "100000" };
  process.env.ALPACA_BASE_URL = "https://paper-api.alpaca.markets";
  process.env.ORDERS_ENABLED = "on";
  process.env.CLS_MODE = "auto";
  seed("2026-12-14T14:00:00Z", { type: "opening_balance", cash: 100000, note: "test" });
});

describe("Section 10: a run starts twice", () => {
  it("skips the same execution id the second time", async () => {
    state.now = new Date("2026-12-16T15:30:00Z");
    const a = await runOnce({ executionId: "e1", scheduledAt: state.now, now: state.now });
    const b = await runOnce({ executionId: "e1", scheduledAt: state.now, now: state.now });
    expect(a).toMatchObject({ ok: true });
    expect(b).toEqual({ skipped: "duplicate execution" });
  });
  it("skips a different run while one holds the lock", async () => {
    state.now = new Date("2026-12-16T15:30:00Z");
    state.lockHeld = true;
    expect(await runOnce({ executionId: "e2", scheduledAt: state.now, now: state.now })).toEqual({ skipped: "another run holds the lock" });
  });
});

describe("Section 10: a run hours late", () => {
  it("places no new buys but still queues the Day 3 close", async () => {
    // Bought Monday 14 Dec; Wednesday 16 Dec is Day 3. Last run was at 10:00 ET, now 11:00 ET.
    seed("2026-12-14T15:00:00Z", opened("c1", "TRMB"));
    seed("2026-12-14T15:00:01Z", { type: "order_submitted", caseId: "c1", orderId: "b1", side: "buy", qty: 70, orderType: "limit", purpose: "buy", limitPrice: 100.5 });
    seed("2026-12-14T15:01:00Z", { type: "order_filled", caseId: "c1", orderId: "b1", side: "buy", qty: 70, price: 100, fillId: "f1" });
    seed("2026-12-14T15:20:00Z", { type: "order_canceled", caseId: "c1", orderId: "b1", reason: "filled" });
    seed("2026-12-16T15:00:00Z", { type: "run", executionId: "prev", scheduledAt: "2026-12-16T15:00:00Z", late: false, note: "" });
    state.orderStatus.b1 = { status: "filled", filled_qty: "70" };
    state.account = { ...state.account, cash: "93000", equity: "100000" };
    state.positions = [{ symbol: "TRMB", qty: "70", market_value: "7000" }];
    state.now = new Date("2026-12-16T16:00:00Z");
    const r = await runOnce({ executionId: "late", scheduledAt: new Date("2026-12-16T13:00:00Z"), now: state.now });
    expect(r).toMatchObject({ ok: true, late: true });
    expect(state.calls).toContain("cls TRMB 70");
    expect(state.calls).not.toContain("collect");
  });
  it("gap rule: a 50-minute gap in market hours is late on Hobby, a 10-minute gap is not", () => {
    const now = new Date("2026-12-16T16:00:00Z");
    expect(isLate(now, now, "2026-12-16T15:10:00Z")).toBe(true);
    expect(isLate(now, now, "2026-12-16T15:50:00Z")).toBe(false);
  });
});

describe("Section 10: an order accepted but never filled", () => {
  it("cancels the buy at 15 minutes and drops the case as unfilled", async () => {
    seed("2026-12-16T15:00:00Z", opened("c2", "XYZ"));
    seed("2026-12-16T15:00:01Z", { type: "order_submitted", caseId: "c2", orderId: "b2", side: "buy", qty: 50, orderType: "limit", purpose: "buy", limitPrice: 100.5 });
    state.orderStatus.b2 = { status: "new", filled_qty: "0" };
    state.now = new Date("2026-12-16T15:16:00Z");
    await runOnce({ executionId: "t1", scheduledAt: state.now, now: state.now });
    expect(state.calls).toContain("cancel b2");
    // The next run sees the cancelled order and drops the case.
    state.now = new Date("2026-12-16T15:26:00Z");
    await runOnce({ executionId: "t2", scheduledAt: state.now, now: state.now });
    const events = state.entries.map((e) => e.event as LedgerEvent);
    expect(events.some((e) => e.type === "order_canceled" && e.reason === "unfilled after 15 min")).toBe(true);
    expect(events.some((e) => e.type === "case_dropped" && e.reason === "unfilled")).toBe(true);
  });
});

describe("Section 12: ledger matches Alpaca to the cent", () => {
  it("records each partial fill at its own price, with zero cash drift", async () => {
    seed("2026-12-16T15:00:00Z", opened("c3", "ABC"));
    seed("2026-12-16T15:00:01Z", { type: "order_submitted", caseId: "c3", orderId: "b3", side: "buy", qty: 100, orderType: "limit", purpose: "buy", limitPrice: 50.5 });
    state.fills = [
      { id: "fa", order_id: "b3", symbol: "ABC", side: "buy", qty: "30", price: "50.01", transaction_time: "2026-12-16T15:01:00Z" },
      { id: "fb", order_id: "b3", symbol: "ABC", side: "buy", qty: "45", price: "50.07", transaction_time: "2026-12-16T15:02:00Z" },
      { id: "fc", order_id: "b3", symbol: "ABC", side: "buy", qty: "25", price: "50.13", transaction_time: "2026-12-16T15:03:00Z" },
    ];
    state.orderStatus.b3 = { status: "filled", filled_qty: "100" };
    const exactCost = 30 * 50.01 + 45 * 50.07 + 25 * 50.13; // 5006.85
    state.account = { ...state.account, cash: (100000 - exactCost).toFixed(2), equity: (100000 - exactCost + 5010).toFixed(2) };
    state.positions = [{ symbol: "ABC", qty: "100", market_value: "5010" }];
    state.now = new Date("2026-12-16T15:05:00Z");
    await runOnce({ executionId: "f1", scheduledAt: state.now, now: state.now });
    // A second run sees the same fills again: they must not be counted twice.
    state.now = new Date("2026-12-16T15:15:00Z");
    await runOnce({ executionId: "f2", scheduledAt: state.now, now: state.now });
    const p = replay(state.entries as Entry[]);
    expect(Math.round(p.cash * 100) / 100).toBe(Math.round((100000 - exactCost) * 100) / 100);
    expect(p.positions.ABC.qty).toBe(100);
    expect(p.auditFlags).toHaveLength(0);
  });
  it("flags any difference above $0.00", () => {
    const flags = compareWithAlpaca(
      { cash: 94993.15, positions: { ABC: { qty: 100 } } },
      { cash: 94993.14, equity: 100003.14, positions: [{ symbol: "ABC", qty: 99, market_value: 5010 }] },
    );
    expect(flags.map((f) => f.check)).toEqual(["cash", "shares ABC", "equity"]);
  });
});

describe("D11: genuine rule emails (DMARC gray)", () => {
  const from = "Squad 1 <squad_1@pg27.mesaschool.co>";
  it("accepts DMARC gray when DKIM passes", () => {
    expect(isGenuine({ from, authentication: { spf: "gray", dkim: "pass", dmarc: "gray" } }, "squad_1@pg27.mesaschool.co").genuine).toBe(true);
  });
  it("accepts DMARC pass", () => {
    expect(isGenuine({ from, authentication: { spf: "pass", dkim: "pass", dmarc: "pass" } }, "squad_1@pg27.mesaschool.co").genuine).toBe(true);
  });
  it("refuses gray with neither SPF nor DKIM passing", () => {
    expect(isGenuine({ from, authentication: { spf: "gray", dkim: "gray", dmarc: "gray" } }, "squad_1@pg27.mesaschool.co").genuine).toBe(false);
  });
  it("refuses a spoofed sender even with passing checks", () => {
    expect(isGenuine({ from: "Karthik <squad_1@pg27-mesaschool.co>", authentication: { spf: "pass", dkim: "pass", dmarc: "pass" } }, "squad_1@pg27.mesaschool.co").genuine).toBe(false);
  });
  it("refuses DMARC fail", () => {
    expect(isGenuine({ from, authentication: { spf: "fail", dkim: "pass", dmarc: "fail" } }, "squad_1@pg27.mesaschool.co").genuine).toBe(false);
  });
});
