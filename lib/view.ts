// Everything the three views read, worked out from the ledger (section 5).
import { DEFAULT_RULES, ordersEnabled, type RuleSet } from "./config";
import { replay, completedTrades, START_CASH, type Entry, type Portfolio } from "./ledger";

import { sampleEntries } from "./sample";
import { compareWithAlpaca, exitDate, holdDay } from "./exits";
import { nyDate, type Calendar } from "./time";
import type { CaseView } from "./ledger";

export type Holding = {
  c: CaseView;
  symbol: string;
  qty: number;
  entryPrice: number;
  price: number;
  value: number;
  weightPct: number;
  pnl: number;
  pnlPct: number;
  openedOn: string;
  holdDay: number;
  exitOn: string;
  exitPlan: string;
  url: string | null;
  headline: string;
};

export type ClosedTrade = { c: CaseView; symbol: string; entryPrice: number; exitPrice: number; pnl: number; pnlPct: number; reason: string; closedAt: string; headline: string; url: string | null };

export type ReconRow = { check: string; ledger: string; alpaca: string; ok: boolean };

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
  trust: { key: string; score: number; closed: number; wrong: number; lastOutcome: number | null }[];
  lastRunAt: string | null;
  lastRunMinutesAgo: number | null;
  cash: number;
  cashPct: number;
  noShorting: boolean | null;
  holdings: Holding[];
  closedTrades: ClosedTrade[];
  recon: { status: "exact" | "flagged" | "unchecked"; rows: ReconRow[]; source: "alpaca" | "ledger-flags" | "none" };
  heartbeatAt: string | null;
  lockBusy: boolean | null;
  inbound: string | null;
};

// Trading days, used when Alpaca's calendar isn't reachable (sample mode, no keys).
function fallbackCalendar(): Calendar {
  const out: string[] = [];
  const holidays = new Set(["2026-12-25", "2027-01-01"]);
  for (let t = Date.UTC(2026, 11, 1); t < Date.UTC(2027, 0, 15); t += 86400000) {
    const d = new Date(t);
    const iso = d.toISOString().slice(0, 10);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !holidays.has(iso)) out.push(iso);
  }
  return out;
}

const fmtDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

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
    for (const e of entries) if (e.event.type === "rules_changed") rules = { ...rules, ...e.event.after };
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
  let alpacaCash: number | null = null;
  let alpacaPositions: { symbol: string; qty: number; market_value: number; current_price: number }[] | null = null;
  let noShorting: boolean | null = mode === "sample" ? true : null;
  let cal: Calendar = fallbackCalendar();
  let lockBusy: boolean | null = null;
  const keys = Boolean((process.env.ALPACA_KEY_ID ?? process.env.ALPACA_API_KEY) && process.env.ALPACA_SECRET_KEY);
  if (mode === "live" && keys) {
    try {
      const b = await import("./broker");
      const [a, pos, cfg, c] = await Promise.all([
        b.account(),
        b.positions(),
        fetch(`${process.env.ALPACA_BASE_URL ?? "https://paper-api.alpaca.markets"}/v2/account/configurations`, {
          headers: { "APCA-API-KEY-ID": (process.env.ALPACA_KEY_ID ?? process.env.ALPACA_API_KEY)!, "APCA-API-SECRET-KEY": process.env.ALPACA_SECRET_KEY! },
          cache: "no-store",
        }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        b.calendar(new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10), new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10)).catch(() => null),
      ]);
      equity = Number(a.equity);
      lastEquity = Number(a.last_equity);
      equitySource = "alpaca";
      alpacaCash = Number(a.cash);
      alpacaPositions = pos.map((x) => ({ symbol: x.symbol, qty: Number(x.qty), market_value: Number(x.market_value), current_price: Number(x.current_price) }));
      noShorting = cfg ? Boolean((cfg as { no_shorting?: boolean }).no_shorting) : null;
      if (c?.length) cal = c;
    } catch {}
  }
  if (mode === "live") {
    try {
      lockBusy = await (await import("./db")).lockHeld();
    } catch {}
  }
  const today = new Date().toISOString().slice(0, 10);
  const costs = Object.entries(p.aiCostByDay);
  const nyToday = mode === "sample" ? "2026-12-17" : nyDate(new Date());

  // Open positions: Alpaca's price when we have it, otherwise the entry price (sample mode).
  const holdings: Holding[] = p.cases
    .filter((c) => c.status === "open" && c.qty > 0)
    .map((c) => {
      const entryPrice = c.boughtQty ? c.buyCost / c.boughtQty : 0;
      const ap = alpacaPositions?.find((x) => x.symbol === c.symbol);
      const price = ap?.current_price ?? (mode === "sample" ? entryPrice * 1.012 : entryPrice);
      const value = price * c.qty;
      const exitOn = exitDate(c, cal, rules);
      const pnl = (price - entryPrice) * c.qty;
      return {
        c, symbol: c.symbol, qty: c.qty, entryPrice, price, value,
        weightPct: equity ? (value / equity) * 100 : 0,
        pnl, pnlPct: entryPrice ? ((price - entryPrice) / entryPrice) * 100 : 0,
        openedOn: fmtDay(nyDate(new Date(c.openedAt!))),
        holdDay: holdDay(c, cal, nyToday),
        exitOn: fmtDay(exitOn),
        exitPlan: p.clsUnsupported || process.env.CLS_MODE === "market" ? "market sell from 3:30 pm ET" : "closing auction (cls) at 4:00 pm ET; 3:30 pm market sell if refused",
        url: c.opened?.url ?? null,
        headline: c.opened?.headline ?? c.symbol,
      };
    });

  const closedTrades: ClosedTrade[] = p.cases
    .filter((c) => c.status === "closed" && c.closed && c.boughtQty > 0)
    .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""))
    .map((c) => {
      const entryPrice = c.buyCost / c.boughtQty;
      const exitPrice = c.sellProceeds / c.boughtQty;
      const broke = c.flags.some((f) => f.startsWith("reason broke"));
      const lastDay = c.closedAt ? nyDate(new Date(c.closedAt)) : "";
      const reason = broke ? "The reason for buying stopped being true, so it was sold early" : lastDay >= rules.finalCloseDate ? "Sold at the Friday close, when the pilot ends" : "Sold at the end of its three-day hold";
      return { c, symbol: c.symbol, entryPrice, exitPrice, pnl: c.closed!.pnl, pnlPct: c.closed!.returnPct, reason, closedAt: c.closedAt!, headline: c.opened?.headline ?? c.symbol, url: c.opened?.url ?? null };
    });

  // Ledger vs Alpaca (section 12)
  let recon: ViewState["recon"] = { status: "unchecked", rows: [], source: "none" };
  const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (alpacaCash !== null && alpacaPositions) {
    const flags = compareWithAlpaca(p, { cash: alpacaCash, equity, positions: alpacaPositions });
    const symbols = [...new Set([...Object.keys(p.positions).filter((k) => p.positions[k].qty), ...alpacaPositions.map((x) => x.symbol)])];
    const rows: ReconRow[] = [
      { check: "Cash", ledger: usd(p.cash), alpaca: usd(alpacaCash), ok: !flags.some((f) => f.check === "cash") },
      ...symbols.map((sym) => ({ check: `${sym} shares`, ledger: String(p.positions[sym]?.qty ?? 0), alpaca: String(alpacaPositions!.find((x) => x.symbol === sym)?.qty ?? 0), ok: !flags.some((f) => f.check === `shares ${sym}`) })),
      { check: "Equity (ledger cash + market value)", ledger: usd(p.cash + alpacaPositions.reduce((a, x) => a + x.market_value, 0)), alpaca: usd(equity), ok: !flags.some((f) => f.check === "equity") },
    ];
    recon = { status: p.openingSet ? (flags.length ? "flagged" : "exact") : "unchecked", rows, source: "alpaca" };
  } else if (p.auditFlags.length || p.openingSet || mode === "sample") {
    const lastRun = p.runs.at(-1)?.at ?? "";
    const recent = p.auditFlags.filter((f) => f.at >= lastRun.slice(0, 13));
    recon = {
      status: recent.length ? "flagged" : mode === "sample" || p.openingSet ? "exact" : "unchecked",
      rows: recent.map((f) => ({ check: f.check, ledger: String(f.ledger), alpaca: String(f.alpaca), ok: false })),
      source: "ledger-flags",
    };
  }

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
    trust: Object.entries(p.trust).map(([key, t]) => ({ key, ...t })).sort((a, b) => b.score - a.score),
    lastRunAt: p.runs.at(-1)?.at ?? null,
    lastRunMinutesAgo: p.runs.at(-1) ? (Date.now() - new Date(p.runs.at(-1)!.at).getTime()) / 60000 : null,
    cash: alpacaCash ?? p.cash,
    cashPct: equity ? ((alpacaCash ?? p.cash) / equity) * 100 : 0,
    noShorting,
    holdings,
    closedTrades,
    recon,
    heartbeatAt: p.heartbeats.at(-1)?.at ?? null,
    lockBusy,
    inbound: process.env.INBOUND_ADDRESS ?? (mode === "sample" ? "rules@sample.resend.app" : null),
  };
}

export const START = START_CASH;

export const money = (n: number, digits = 0) =>
  `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const signedMoney = (n: number, digits = 0) => `${n > 0 ? "+" : n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const signedPct = (n: number, digits = 2) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`;
