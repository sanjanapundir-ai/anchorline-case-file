// The Judge: plain code only (section 5). It applies the rubric and the money rules and
// gives a verdict. The AI's input arrives only as marks with quotes; a mark whose quote
// isn't found word for word in the source text counts as 0.

import { BOUNDS, PRIMARY_HOSTS, TRIM_GAP_PCT, type RuleSet } from "./config";

// ---------- Rubric (provisional: the owner's pasted 10-dimension rubric, with the parts
// that contradicted D3 removed; see REVIEW.md item 1) ----------

export type Level = 0 | 5 | 10;
export type Mark = { level: Level; quote?: string };

export const RUBRIC = [
  { key: "source", label: "Source verifiability and link", weight: 10, gate: true, by: "code" },
  { key: "attribution", label: "Direct company attribution", weight: 10, gate: true, by: "advocate" },
  { key: "consistency", label: "Factual consistency", weight: 10, gate: true, by: "code" },
  { key: "freshness", label: "Published after the previous close (D3)", weight: 10, gate: true, by: "code" },
  { key: "materiality", label: "Catalyst materiality", weight: 15, gate: false, by: "advocate" },
  { key: "specificity", label: "Quantitative specificity", weight: 10, gate: false, by: "advocate" },
  { key: "direction", label: "Positive for holders (buy only, D5)", weight: 10, gate: false, by: "advocate" },
  { key: "challenger", label: "Survived the Challenger", weight: 10, gate: false, by: "challenger" },
  { key: "entry", label: "Valid quote and spread", weight: 10, gate: false, by: "code" },
  { key: "ruleFit", label: "Portfolio and rule fit", weight: 5, gate: false, by: "code" },
] as const;

export type RubricKey = (typeof RUBRIC)[number]["key"];
export type Marks = Record<RubricKey, Mark>;

const norm = (s: string) => s.replace(/\s+/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim().toLowerCase();

/** A quote counts only if it appears word for word in the source (section 6: no quote, 0). */
export function quoteFound(quote: string | undefined, source: string): boolean {
  if (!quote || quote.trim().length < 8) return false;
  return norm(source).includes(norm(quote));
}

export function scoreCase(marks: Marks, sourceText: string) {
  const points: Record<string, number> = {};
  const failedGates: string[] = [];
  let total = 0;
  for (const item of RUBRIC) {
    const m = marks[item.key];
    let level: Level = m?.level ?? 0;
    // AI-given marks need a verified quote. Code-given marks are facts code checked itself.
    if (item.by !== "code" && level > 0 && !quoteFound(m?.quote, sourceText)) level = 0;
    const pts = (item.weight * level) / 10;
    points[item.key] = pts;
    total += pts;
    if (item.gate && level === 0) failedGates.push(item.key);
  }
  return { total: Math.round(total * 10) / 10, points, failedGates };
}

// ---------- Code-given marks ----------

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function isPrimary(url: string): boolean {
  const h = hostOf(url);
  return PRIMARY_HOSTS.some((p) => h === p || h.endsWith("." + p));
}

export function sourceMark(url: string | null, linkOpens: boolean, via: string = "direct"): Mark {
  if (!url || !linkOpens) return { level: 0 };
  if (via === "licensed-copy" || via === "page-summary") return { level: 5 };
  return { level: isPrimary(url) ? 10 : 5 };
}

export function freshnessMark(publishedAt: Date, prevClose: Date): Mark {
  return { level: publishedAt.getTime() > prevClose.getTime() ? 10 : 0 };
}

/** D4: a reported factual clash (two quotes) blocks the case. */
export function consistencyMark(clash: { quoteA: string; quoteB: string } | null): Mark {
  return { level: clash ? 0 : 10 };
}

export function entryMark(bid: number | null, ask: number | null): Mark {
  if (!bid || !ask || ask <= 0 || bid <= 0 || ask < bid) return { level: 0 };
  const spreadPct = ((ask - bid) / ((ask + bid) / 2)) * 100;
  if (spreadPct <= 0.5) return { level: 10 };
  if (spreadPct <= 1.0) return { level: 5 };
  return { level: 0 };
}

// ---------- Money rules ----------

/** D6 + D11: size = min + (max-min) * (score - pass)/(top - pass), clamped under the trim line. */
export function sizePct(score: number, rules: RuleSet, passMark = rules.passMark, top = 100): number {
  if (score < passMark) return 0;
  const frac = top === passMark ? 1 : (score - passMark) / (top - passMark);
  const raw = rules.minSizePct + (rules.maxSizePct - rules.minSizePct) * Math.min(1, Math.max(0, frac));
  return Math.min(raw, rules.capPct - TRIM_GAP_PCT);
}

export type BuyCheck = {
  ok: boolean;
  reasons: string[];
  qty: number;
  limitPrice: number;
};

/** Whole shares only (D7), cash floor (D6), cap (D6), one position per stock (D9). */
export function planBuy(args: {
  sizePct: number;
  equity: number;
  cash: number;
  pendingBuyCash: number;
  lastPrice: number;
  limitBufferPct: number;
  rules: RuleSet;
  heldSymbols: string[];
  symbol: string;
}): BuyCheck {
  const reasons: string[] = [];
  const limitPrice = Math.round(args.lastPrice * (1 + args.limitBufferPct / 100) * 100) / 100;
  if (args.heldSymbols.includes(args.symbol)) reasons.push("already held (D9)");
  const target = (args.sizePct / 100) * args.equity;
  const wanted = Math.floor(target / limitPrice);
  let qty = wanted;
  const floor = (args.rules.cashReservePct / 100) * args.equity;
  const spendable = args.cash - args.pendingBuyCash - floor;
  if (qty * limitPrice > spendable) qty = Math.floor(Math.max(0, spendable) / limitPrice);
  // A leftover crumb isn't a position: less than half the planned shares means no buy.
  if (qty < 1 || qty < wanted * 0.5) reasons.push("not enough cash above the reserve (D6)");
  if ((qty * limitPrice) / args.equity > args.rules.capPct / 100) reasons.push("would break the cap (D6)");
  return { ok: reasons.length === 0, reasons, qty: Math.max(0, qty), limitPrice };
}

/** D6: anything above the cap is sold back to cap - 0.5%. Returns shares to sell. */
export function trimQty(qty: number, price: number, equity: number, rules: RuleSet): number {
  const value = qty * price;
  if (value / equity <= rules.capPct / 100) return 0;
  const targetValue = ((rules.capPct - TRIM_GAP_PCT) / 100) * equity;
  return Math.min(qty, Math.ceil((value - targetValue) / price));
}

/** Section 10: two good cases, cash for one. Highest score first, then earliest news. */
/** Highest score first; on a tie, the more trusted source (section 7); then the earliest news. */
export function rankCases<T extends { score: number; publishedAt: string; trust?: number }>(cases: T[]): T[] {
  return [...cases].sort((a, b) => b.score - a.score || (b.trust ?? 0.5) - (a.trust ?? 0.5) || a.publishedAt.localeCompare(b.publishedAt));
}

/** D9: re-entry only from the next trading day, and only on news published after the exit. */
export function reentryAllowed(args: { lastExitAt: Date | null; lastExitDate: string | null; today: string; publishedAt: Date }): boolean {
  if (!args.lastExitAt || !args.lastExitDate) return true;
  if (args.today <= args.lastExitDate) return false;
  return args.publishedAt.getTime() > args.lastExitAt.getTime();
}

// ---------- Email rule changes (D11) ----------

export type ProposedChange =
  | { kind: "number"; field: keyof typeof BOUNDS; value: number }
  | { kind: "ban_symbol"; value: string }
  | { kind: "ban_sector"; value: string }
  | { kind: "max_trades_per_day"; value: number }
  | { kind: "no_trade_first_minutes"; value: number }
  | { kind: "exit_by"; value: string }
  | { kind: "report_time_ist"; value: string };

export function applyChange(rules: RuleSet, ch: ProposedChange): { ok: true; rules: RuleSet } | { ok: false; why: string } {
  const r: RuleSet = { ...rules, bannedSymbols: [...rules.bannedSymbols], bannedSectors: [...rules.bannedSectors], version: rules.version + 1 };
  switch (ch.kind) {
    case "number": {
      const b = BOUNDS[ch.field];
      if (!b) return { ok: false, why: "not a changeable number" };
      if (!Number.isFinite(ch.value) || ch.value < b[0] || ch.value > b[1]) return { ok: false, why: `${ch.field} must be within ${b[0]}–${b[1]}` };
      (r as Record<string, unknown>)[ch.field] = ch.value;
      if (r.minSizePct > r.maxSizePct) return { ok: false, why: "smallest size would exceed largest size" };
      // D11: largest size never above the trim line
      r.maxSizePct = Math.min(r.maxSizePct, r.capPct - TRIM_GAP_PCT);
      r.minSizePct = Math.min(r.minSizePct, r.maxSizePct);
      return { ok: true, rules: r };
    }
    case "ban_symbol":
      if (!/^[A-Z.]{1,6}$/.test(ch.value)) return { ok: false, why: "not a ticker" };
      r.bannedSymbols.push(ch.value);
      return { ok: true, rules: r };
    case "ban_sector":
      if (!ch.value.trim()) return { ok: false, why: "empty sector" };
      r.bannedSectors.push(ch.value.trim().toLowerCase());
      return { ok: true, rules: r };
    case "max_trades_per_day":
      if (!Number.isInteger(ch.value) || ch.value < 0 || ch.value > 50) return { ok: false, why: "trade cap must be 0–50" };
      r.maxNewTradesPerDay = ch.value;
      return { ok: true, rules: r };
    case "no_trade_first_minutes":
      if (!Number.isInteger(ch.value) || ch.value < 0 || ch.value > 390) return { ok: false, why: "window must be 0–390 minutes" };
      r.noTradeFirstMinutes = ch.value;
      return { ok: true, rules: r };
    case "exit_by":
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ch.value)) return { ok: false, why: "date must be YYYY-MM-DD" };
      if (ch.value > rules.finalCloseDate) return { ok: false, why: "can only move the exit earlier" };
      r.exitBy = ch.value;
      r.finalCloseDate = ch.value;
      if (r.lastBuyDate > ch.value) r.lastBuyDate = ch.value;
      return { ok: true, rules: r };
    case "report_time_ist":
      if (!/^\d{2}:\d{2}$/.test(ch.value) || ch.value > rules.reportTimeIst) return { ok: false, why: "can only move the report earlier" };
      r.reportTimeIst = ch.value;
      return { ok: true, rules: r };
  }
}
