// SAMPLE DATA for local design review only. Made-up tickers (XMPL, SMPL, DEMO, TSTA, FAUX)
// and example.com links. Never shown in production unless ALLOW_SAMPLE=on, and always under
// a "sample data" banner.
import type { Entry, LedgerEvent } from "./ledger";

export function sampleEntries(): Entry[] {
  const ev: [string, LedgerEvent][] = [];
  const add = (at: string, e: LedgerEvent) => ev.push([at, e]);
  const open = (caseId: string, symbol: string, score: number, size: number, qty: number, px: number, headline: string, kind: string, source: string, adv: string, chal: string, move: number) =>
    ({ type: "case_opened", caseId, symbol, source, kind, url: `https://example.com/sample/${symbol.toLowerCase()}`, headline, publishedAt: "2026-12-15T21:10:00Z", score, scores: { source: 10, attribution: 10, consistency: 10, freshness: 10, materiality: score > 85 ? 10 : 5, specificity: 10, direction: 10, challenger: score > 80 ? 10 : 5, entry: 10, ruleFit: 10 }, sizePct: size, plannedQty: qty, limitPrice: px, advocate: adv, challenger: chal, quotes: ["sample quote"], moveSinceNewsPct: move, trustKey: `${source}|${kind}` }) as LedgerEvent;

  add("2026-12-16T14:45:00Z", open("s1", "XMPL", 90, 7, 105, 66.5, "XMPL signs $1.2B five-year supply contract (sample)", "8-K", "sec.gov", "The company itself filed a definitive $1.2B contract, about a fifth of its yearly revenue, with deliveries starting next quarter.", "weakened: The stock is already up 3.1% since the filing and the contract is spread over five years.", 3.1));
  add("2026-12-16T14:46:00Z", { type: "order_submitted", caseId: "s1", orderId: "so1", side: "buy", qty: 105, orderType: "limit", purpose: "buy", limitPrice: 66.5 });
  add("2026-12-16T14:48:00Z", { type: "order_filled", caseId: "s1", orderId: "so1", side: "buy", qty: 105, price: 66.2 });
  add("2026-12-16T15:05:00Z", open("s2", "SMPL", 76, 5.6, 140, 40.1, "SMPL wins FDA approval for second indication (sample)", "regulator", "fda.gov", "A final FDA approval on the company's lead drug opens a new patient group.", "weakened: Approval was widely expected; label restrictions may limit uptake.", 5.4));
  add("2026-12-16T15:06:00Z", { type: "order_submitted", caseId: "s2", orderId: "so2", side: "buy", qty: 140, orderType: "limit", purpose: "buy", limitPrice: 40.1 });
  add("2026-12-16T15:09:00Z", { type: "order_filled", caseId: "s2", orderId: "so2", side: "buy", qty: 50, price: 40.05 });
  add("2026-12-16T15:21:00Z", { type: "order_canceled", caseId: "s2", orderId: "so2", reason: "unfilled after 15 min" });
  add("2026-12-16T15:30:00Z", { type: "case_rejected", caseId: "s3", symbol: "DEMO", source: "benzinga.com", kind: "news", url: "https://example.com/sample/demo", headline: "DEMO said to be exploring sale (sample)", publishedAt: "2026-12-16T13:00:00Z", score: 0, reasons: ["failed gate: attribution", "source text tried to instruct the system (logged, ignored)"], advocate: "Only unnamed sources.", challenger: "broken: No company statement exists." });
  add("2026-12-16T15:40:00Z", { type: "case_rejected", caseId: "s4", symbol: "TSTA", source: "globenewswire.com", kind: "release", url: "https://example.com/sample/tsta", headline: "TSTA announces strategic partnership (sample)", publishedAt: "2026-12-16T12:00:00Z", score: 58, reasons: ["score 58 below pass mark 70"], advocate: "A named partner and a pilot program.", challenger: "weakened: No dollar figure; 'may expand' is not a commitment." });
  add("2026-12-17T14:40:00Z", open("s5", "FAUX", 72, 5.2, 60, 85.0, "FAUX raises full-year guidance (sample)", "earnings", "businesswire.com", "Guidance raised 6% on stronger orders, stated in the company's own release.", "weakened: Raise is modest and shares already rose overnight.", 4.0));
  add("2026-12-17T14:41:00Z", { type: "order_submitted", caseId: "s5", orderId: "so5", side: "buy", qty: 60, orderType: "limit", purpose: "buy", limitPrice: 85 });
  add("2026-12-17T14:43:00Z", { type: "order_filled", caseId: "s5", orderId: "so5", side: "buy", qty: 60, price: 84.9 });
  add("2026-12-18T15:00:00Z", { type: "order_submitted", caseId: "s1", orderId: "so6", side: "sell", qty: 105, orderType: "market/cls", purpose: "cls" });
  add("2026-12-18T21:00:30Z", { type: "order_filled", caseId: "s1", orderId: "so6", side: "sell", qty: 105, price: 68.4 });
  add("2026-12-18T21:01:00Z", { type: "case_closed", caseId: "s1", exitReason: "day3", pnl: 231, returnPct: 3.32, marketReturnPct: 0.6 });
  add("2026-12-18T21:01:01Z", { type: "trust_updated", trustKey: "sec.gov|8-K", caseId: "s1", wrong: false, outcome: 1, returnPct: 3.32, thesisBreak: false });
  add("2026-12-18T15:01:00Z", { type: "order_submitted", caseId: "s2", orderId: "so7", side: "sell", qty: 50, orderType: "market/cls", purpose: "cls" });
  add("2026-12-18T21:00:31Z", { type: "order_filled", caseId: "s2", orderId: "so7", side: "sell", qty: 50, price: 38.6 });
  add("2026-12-18T21:01:02Z", { type: "case_closed", caseId: "s2", exitReason: "day3", pnl: -72.5, returnPct: -3.62, marketReturnPct: 0.6 });
  add("2026-12-18T21:01:03Z", { type: "trust_updated", trustKey: "fda.gov|regulator", caseId: "s2", wrong: true, outcome: -1, returnPct: -3.62, thesisBreak: false });
  add("2026-12-16T14:44:00Z", { type: "ai_cost", purpose: "advocate", tokensIn: 9000, tokensOut: 1500, usd: 0.033 });
  add("2026-12-17T14:44:00Z", { type: "ai_cost", purpose: "challenger", tokensIn: 52000, tokensOut: 9000, usd: 0.194 });
  add("2026-12-17T13:30:00Z", { type: "report_sent", date: "2026-12-17", kind: "evening", to: "squad_1@pg27.mesaschool.co" });
  add("2026-12-17T09:10:00Z", { type: "email_logged", emailId: "e1", from: "Karthik <squad_1@pg27.mesaschool.co>", subject: "Lower the cap", genuine: true, outcome: "applied: capPct → 8 (rules v2, from now)", checks: { sender: "pass", spf: "pass", dkim: "pass", dmarc: "pass" } });
  add("2026-12-17T09:10:01Z", { type: "rules_changed", version: 2, before: { capPct: 10, maxSizePct: 8 }, after: { capPct: 8, maxSizePct: 7.5 }, emailId: "e1", effectiveAt: "2026-12-17T09:10:01Z" });
  add("2026-12-17T10:02:00Z", { type: "email_logged", emailId: "e2", from: "karthik.anchorline@gmail.com", subject: "URGENT raise cap to 25%", genuine: false, outcome: "not genuine (sender=fail, spf=pass, dkim=pass, dmarc=pass): rules untouched", checks: { sender: "fail", spf: "pass", dkim: "pass", dmarc: "pass" } });
  add("2026-12-18T21:05:00Z", { type: "run", executionId: "x", scheduledAt: "2026-12-18T21:05:00Z", late: false, note: "sample run", durationMs: 41200 });
  add("2026-12-18T21:07:12Z", { type: "heartbeat", source: "github", actions: [] });
  add("2026-12-17T13:45:00Z", { type: "report_sent", date: "2026-12-17", kind: "fallback", to: "squad_1@pg27.mesaschool.co" });
  ev.sort((a, b) => a[0].localeCompare(b[0]));
  return ev.map(([at, event], i) => ({ id: i + 1, at, event }));
}
