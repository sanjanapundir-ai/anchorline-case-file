// Shared by the runner and the dashboard: when each position must be sold, and the
// ledger-versus-Alpaca comparison (section 12).
import type { RuleSet } from "./config";
import type { CaseView, LedgerEvent } from "./ledger";
import { dayN, nyDate, type Calendar } from "./time";

export function exitDate(c: CaseView, cal: Calendar, rules: RuleSet): string {
  const opened = nyDate(new Date(c.openedAt!));
  const openDay = cal.includes(opened) ? opened : cal.find((d) => d > opened) ?? opened;
  let d = dayN(openDay, rules.maxHoldDays, cal);
  if (rules.finalCloseDate < d) d = rules.finalCloseDate;
  if (rules.exitBy && rules.exitBy < d) d = rules.exitBy;
  return d;
}

/** Which trading day of the hold today is (Day 1 = the day it was bought). */
export function holdDay(c: CaseView, cal: Calendar, today: string): number {
  const opened = nyDate(new Date(c.openedAt!));
  return cal.filter((d) => d >= opened && d <= today).length || 1;
}

type AuditFlag = Extract<LedgerEvent, { type: "audit_flag" }>;

/** Any difference above $0.00 (or one share) is flagged. */
export function compareWithAlpaca(
  ledger: { cash: number; positions: Record<string, { qty: number }> },
  alpaca: { cash: number; equity: number; positions: { symbol: string; qty: number; market_value: number }[] },
): AuditFlag[] {
  const flags: AuditFlag[] = [];
  const cents = (n: number) => Math.round(n * 100) / 100;
  const cashDiff = cents(ledger.cash - alpaca.cash);
  if (Math.abs(cashDiff) > 0) flags.push({ type: "audit_flag", check: "cash", ledger: cents(ledger.cash), alpaca: cents(alpaca.cash), diff: cashDiff });
  const symbols = new Set([...Object.keys(ledger.positions).filter((k) => ledger.positions[k].qty !== 0), ...alpaca.positions.map((p) => p.symbol)]);
  for (const sym of symbols) {
    const l = ledger.positions[sym]?.qty ?? 0;
    const a = alpaca.positions.find((p) => p.symbol === sym)?.qty ?? 0;
    if (l !== a) flags.push({ type: "audit_flag", check: `shares ${sym}`, ledger: l, alpaca: a, diff: l - a });
  }
  const ledgerEquity = cents(ledger.cash + alpaca.positions.reduce((s, p) => s + p.market_value, 0));
  const eqDiff = cents(ledgerEquity - alpaca.equity);
  if (Math.abs(eqDiff) > 0) flags.push({ type: "audit_flag", check: "equity", ledger: ledgerEquity, alpaca: cents(alpaca.equity), diff: eqDiff, detail: "ledger cash + Alpaca market value vs Alpaca equity" });
  return flags;
}
