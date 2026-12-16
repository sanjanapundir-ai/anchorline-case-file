import { fresh as freshTrust, nextTrust, sourceOf, type TrustRecord } from "./trust";
// Append-only case ledger (section 5). Nothing is edited or deleted: a correction is a new
// entry whose `corrects` points at the old one. Portfolio, report and dashboard are all
// worked out from replay(), so they can't disagree.

export const START_CASH = 100_000;

export type LedgerEvent =
  | { type: "case_opened"; caseId: string; symbol: string; source: string; kind: string; url: string; headline: string; publishedAt: string; score: number; scores: Record<string, number>; sizePct: number; plannedQty: number; limitPrice: number; advocate: string; challenger: string; quotes: string[]; moveSinceNewsPct: number | null; trustKey: string; dryRun?: boolean; backup?: boolean; evidenceVia?: string }
  | { type: "case_rejected"; caseId: string; symbol: string; source: string; kind: string; url: string; headline: string; publishedAt: string; score: number; reasons: string[]; advocate?: string; challenger?: string }
  | { type: "order_submitted"; caseId: string; orderId: string; side: "buy" | "sell"; qty: number; orderType: string; purpose: "buy" | "trim" | "exit" | "cls" | "test"; limitPrice?: number; dryRun?: boolean }
  | { type: "order_filled"; caseId: string; orderId: string; side: "buy" | "sell"; qty: number; price: number; fillId?: string }
  | { type: "order_canceled"; caseId: string; orderId: string; reason: string }
  | { type: "case_dropped"; caseId: string; reason: "unfilled" | string }
  | { type: "case_closed"; caseId: string; exitReason: "day3" | "reason_broke" | "final_close" | string; pnl: number; returnPct: number; marketReturnPct: number | null }
  | { type: "exit_flagged"; caseId: string; note: string; quotes: string[] }
  | { type: "cls_unsupported"; reason: string }
  | { type: "opening_balance"; cash: number; note: string }
  | { type: "audit_flag"; check: string; ledger: number; alpaca: number; diff: number; detail?: string }
  | { type: "trust_updated"; trustKey: string; caseId: string; wrong: boolean; outcome?: number; returnPct?: number; thesisBreak?: boolean }
  | { type: "rules_changed"; version: number; before: Record<string, unknown>; after: Record<string, unknown>; emailId: string; effectiveAt: string }
  | { type: "email_logged"; emailId: string; from: string; subject: string; genuine: boolean; outcome: string; checks: Record<string, string> }
  | { type: "report_sent"; date: string; kind: "evening" | "fallback" | "final"; to: string }
  | { type: "email_sent"; to: string; purpose: "reply" | "alert"; inReplyTo?: string }
  | { type: "ai_cost"; purpose: string; caseId?: string; tokensIn: number; tokensOut: number; usd: number }
  | { type: "run"; executionId: string; scheduledAt: string; late: boolean; note: string; durationMs?: number }
  | { type: "heartbeat"; source: "github"; actions: string[] }
  | { type: "correction"; corrects: number; note: string; replacement?: LedgerEvent };

export type Entry = { id: number; at: string; event: LedgerEvent };

export type CaseView = {
  caseId: string;
  symbol: string;
  status: "open" | "closed" | "dropped" | "rejected" | "pending" | "dry";
  opened?: Extract<LedgerEvent, { type: "case_opened" }>;
  rejected?: Extract<LedgerEvent, { type: "case_rejected" }>;
  closed?: Extract<LedgerEvent, { type: "case_closed" }>;
  openedAt?: string;
  closedAt?: string;
  qty: number; // shares currently held for this case
  boughtQty: number;
  buyCost: number;
  sellProceeds: number;
  orders: { orderId: string; side: string; purpose: string; qty: number; filled: number; done: boolean; at: string; dryRun?: boolean; fillIds: string[] }[];
  flags: string[];
  smallFill: boolean;
};

export type Portfolio = {
  cash: number;
  positions: Record<string, { qty: number; cost: number; caseId: string }>;
  cases: CaseView[];
  rulesVersion: number;
  aiCostByDay: Record<string, number>;
  trust: Record<string, TrustRecord>;
  reports: (Extract<LedgerEvent, { type: "report_sent" }> & { at: string })[];
  sends: { at: string; kind: string }[];
  runs: (Extract<LedgerEvent, { type: "run" }> & { at: string })[];
  clsUnsupported: boolean;
  openingSet: boolean;
  auditFlags: (Extract<LedgerEvent, { type: "audit_flag" }> & { at: string })[];
  heartbeats: (Extract<LedgerEvent, { type: "heartbeat" }> & { at: string })[];
  emails: (Extract<LedgerEvent, { type: "email_logged" }> & { at: string })[];
  ruleChanges: (Extract<LedgerEvent, { type: "rules_changed" }> & { at: string })[];
};

/** Deterministic: the same entries always give the same portfolio. */
export function replay(entries: Entry[]): Portfolio {
  const corrected = new Map<number, LedgerEvent | null>();
  for (const e of entries) {
    if (e.event.type === "correction") corrected.set(e.event.corrects, e.event.replacement ?? null);
  }
  const p: Portfolio = { cash: START_CASH, positions: {}, cases: [], rulesVersion: 1, aiCostByDay: {}, trust: {}, reports: [], sends: [], runs: [], emails: [], ruleChanges: [], clsUnsupported: false, openingSet: false, auditFlags: [], heartbeats: [] };
  const byId = new Map<string, CaseView>();
  const getCase = (caseId: string, symbol = "?"): CaseView => {
    let c = byId.get(caseId);
    if (!c) {
      c = { caseId, symbol, status: "pending", qty: 0, boughtQty: 0, buyCost: 0, sellProceeds: 0, orders: [], flags: [], smallFill: false };
      byId.set(caseId, c);
      p.cases.push(c);
    }
    return c;
  };

  const sorted = [...entries].sort((a, b) => a.id - b.id);
  const seenFills = new Set<string>();
  for (const entry of sorted) {
    const ev = corrected.has(entry.id) ? corrected.get(entry.id) : entry.event;
    if (!ev || ev.type === "correction") continue;
    switch (ev.type) {
      case "case_opened": {
        const c = getCase(ev.caseId, ev.symbol);
        c.symbol = ev.symbol;
        c.opened = ev;
        c.status = ev.dryRun ? "dry" : "open";
        c.openedAt = entry.at;
        break;
      }
      case "case_rejected": {
        const c = getCase(ev.caseId, ev.symbol);
        c.rejected = ev;
        c.status = "rejected";
        c.openedAt = entry.at;
        break;
      }
      case "order_submitted": {
        const c = getCase(ev.caseId);
        c.orders.push({ orderId: ev.orderId, side: ev.side, purpose: ev.purpose, qty: ev.qty, filled: 0, done: false, at: entry.at, dryRun: ev.dryRun, fillIds: [] });
        break;
      }
      case "order_filled": {
        if (ev.fillId) {
          if (seenFills.has(ev.fillId)) break; // the same Alpaca fill is never counted twice
          seenFills.add(ev.fillId);
        }
        const c = getCase(ev.caseId);
        const o = c.orders.find((x) => x.orderId === ev.orderId);
        if (o) {
          o.filled += ev.qty;
          if (ev.fillId) o.fillIds.push(ev.fillId);
          if (o.filled >= o.qty) o.done = true;
        }
        const pos = (p.positions[c.symbol] ??= { qty: 0, cost: 0, caseId: c.caseId });
        if (ev.side === "buy") {
          p.cash -= ev.qty * ev.price;
          pos.qty += ev.qty;
          pos.cost += ev.qty * ev.price;
          c.qty += ev.qty;
          c.boughtQty += ev.qty;
          c.buyCost += ev.qty * ev.price;
        } else {
          p.cash += ev.qty * ev.price;
          const avg = pos.qty > 0 ? pos.cost / pos.qty : 0;
          pos.cost -= avg * ev.qty;
          pos.qty -= ev.qty;
          c.qty -= ev.qty;
          c.sellProceeds += ev.qty * ev.price;
        }
        if (pos.qty <= 0) delete p.positions[c.symbol];
        break;
      }
      case "order_canceled": {
        const c = getCase(ev.caseId);
        const o = c.orders.find((x) => x.orderId === ev.orderId);
        if (o) o.done = true;
        break;
      }
      case "case_dropped": {
        const c = getCase(ev.caseId);
        c.status = "dropped";
        c.flags.push(`dropped: ${ev.reason}`);
        break;
      }
      case "case_closed": {
        const c = getCase(ev.caseId);
        c.status = "closed";
        c.closed = ev;
        c.closedAt = entry.at;
        const planned = c.opened?.plannedQty ?? c.boughtQty;
        c.smallFill = planned > 0 && c.boughtQty < planned * 0.5; // D10
        break;
      }
      case "exit_flagged":
        getCase(ev.caseId).flags.push(ev.note);
        break;
      case "trust_updated": {
        const t = (p.trust[sourceOf(ev.trustKey)] ??= freshTrust());
        const o = ev.outcome ?? (ev.wrong ? -1 : 1);
        t.closed += 1;
        if (o < 0) t.wrong += 1;
        t.score = nextTrust(t.score, o);
        t.lastOutcome = o;
        break;
      }
      case "rules_changed":
        p.rulesVersion = ev.version;
        p.ruleChanges.push({ ...ev, at: entry.at });
        break;
      case "email_logged":
        p.emails.push({ ...ev, at: entry.at });
        break;
      case "report_sent":
        p.reports.push({ ...ev, at: entry.at });
        p.sends.push({ at: entry.at, kind: ev.kind });
        break;
      case "email_sent":
        p.sends.push({ at: entry.at, kind: ev.purpose });
        break;
      case "ai_cost": {
        const day = entry.at.slice(0, 10);
        p.aiCostByDay[day] = (p.aiCostByDay[day] ?? 0) + ev.usd;
        break;
      }
      case "run":
        p.runs.push({ ...ev, at: entry.at });
        break;
      case "opening_balance":
        // The paper account's real cash when orders were switched on (e.g. after the step 6 test).
        if (!p.openingSet) p.cash += ev.cash - START_CASH;
        p.openingSet = true;
        break;
      case "cls_unsupported":
        p.clsUnsupported = true;
        break;
      case "heartbeat":
        p.heartbeats.push({ ...ev, at: entry.at });
        break;
      case "audit_flag":
        p.auditFlags.push({ ...ev, at: entry.at });
        break;
    }
  }
  return p;
}

export function completedTrades(p: Portfolio) {
  const closed = p.cases.filter((c) => c.status === "closed");
  return { count: closed.length, smallFills: closed.filter((c) => c.smallFill).length };
}
