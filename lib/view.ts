// Everything the three views read, worked out from the ledger (section 5).
import { DEFAULT_RULES, ordersEnabled, type RuleSet } from "./config";
import { replay, completedTrades, START_CASH, type Entry, type Portfolio } from "./ledger";
import { trustStatus } from "./trust";
import { sampleEntries } from "./sample";

export const FAMILIES = 14;
// Provisional (REVIEW item 12): one representative family's share is an equal 1/14.
export const FAMILY_SHARE = 1 / FAMILIES;

export type ViewState = {
  mode: "live" | "sample" | "not-connected";
  p: Portfolio;
  rules: RuleSet;
  equity: number;
  lastEquity: number | null;
  equitySource: "alpaca" | "ledger";
  ordersOn: boolean;
  trades: { count: number; smallFills: number };
  costToday: number;
  costTotal: number;
  trust: { key: string; score: number; closed: number; wrong: number; active: boolean; suspended: boolean }[];
  lastRunAt: string | null;
  lastRunMinutesAgo: number | null;
};

function ledgerEquity(p: Portfolio) {
  return p.cash + Object.values(p.positions).reduce((a, x) => a + x.cost, 0);
}

export async function loadState(opts: { sample?: boolean } = {}): Promise<ViewState> {
  let entries: Entry[] = [];
  let mode: ViewState["mode"] = "live";
  let rules = DEFAULT_RULES;
  const allowSample = process.env.NODE_ENV !== "production" || process.env.ALLOW_SAMPLE === "on";
  if (opts.sample && allowSample) {
    entries = sampleEntries();
    mode = "sample";
  } else if (!process.env.DATABASE_URL) {
    mode = "not-connected";
  } else {
    const db = await import("./db");
    entries = await db.allEntries();
    rules = await db.currentRules();
  }
  const p = replay(entries);
  let equity = ledgerEquity(p);
  let lastEquity: number | null = null;
  let equitySource: ViewState["equitySource"] = "ledger";
  if (mode === "live" && process.env.ALPACA_KEY_ID) {
    try {
      const { account } = await import("./broker");
      const a = await account();
      equity = Number(a.equity);
      lastEquity = Number(a.last_equity);
      equitySource = "alpaca";
    } catch {}
  }
  const today = new Date().toISOString().slice(0, 10);
  const costs = Object.entries(p.aiCostByDay);
  return {
    mode,
    p,
    rules,
    equity,
    lastEquity,
    equitySource,
    ordersOn: mode === "sample" ? true : ordersEnabled(),
    trades: completedTrades(p),
    costToday: p.aiCostByDay[today] ?? (mode === "sample" ? costs.at(-1)?.[1] ?? 0 : 0),
    costTotal: costs.reduce((a, [, v]) => a + v, 0),
    trust: Object.entries(p.trust).map(([key, t]) => ({ key, ...trustStatus(t) })).sort((a, b) => b.closed - a.closed),
    lastRunAt: p.runs.at(-1)?.at ?? null,
    lastRunMinutesAgo: p.runs.at(-1) ? (Date.now() - new Date(p.runs.at(-1)!.at).getTime()) / 60000 : null,
  };
}

export const START = START_CASH;

export const money = (n: number, digits = 0) =>
  `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const signedMoney = (n: number, digits = 0) => `${n > 0 ? "+" : n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const signedPct = (n: number, digits = 2) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`;
