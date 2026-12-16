// The evening report (brief: each evening before the US open, even on a quiet day).
// Plain words, readable on a phone in 30 seconds (section 8).
import { completedTrades, type Portfolio } from "./ledger";

export type ReportInput = { p: Portfolio; equity: number | null; lastEquity: number | null; dateIst: string; missedRuns: number; kind: "evening" | "fallback" | "final" };

const usd = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`;

export function buildReport({ p, equity, lastEquity, dateIst, missedRuns, kind }: ReportInput) {
  const done = completedTrades(p);
  const since = Date.now() - 26 * 3600 * 1000;
  const recent = (iso?: string) => (iso ? new Date(iso).getTime() > since : false);
  const closed = p.cases.filter((c) => c.status === "closed" && recent(c.closedAt));
  const opened = p.cases.filter((c) => (c.status === "open" || c.status === "closed") && recent(c.openedAt));
  const rejected = p.cases.filter((c) => c.status === "rejected" && recent(c.openedAt)).length;
  const open = p.cases.filter((c) => c.status === "open" && c.qty > 0);
  const aiCost = Object.entries(p.aiCostByDay).filter(([d]) => new Date(d).getTime() > since - 86400000).reduce((a, [, v]) => a + v, 0);
  const total = equity ?? null;
  const dayChange = equity !== null && lastEquity ? equity - lastEquity : null;
  const quiet = closed.length === 0 && opened.length === 0;

  const lines: string[] = [];
  const title =
    kind === "fallback"
      ? `Anchorline — FALLBACK report ${dateIst}: a scheduled run was missed`
      : kind === "final"
        ? `Anchorline — final pilot report`
        : `Anchorline — evening report ${dateIst}${quiet ? " (quiet day)" : ""}`;
  if (kind === "fallback") lines.push("The system missed a scheduled run. No new trades were placed while it was down. Exits and this report still run.");
  lines.push(total !== null ? `Portfolio: ${usd(total)}${dayChange !== null ? ` (${dayChange >= 0 ? "up" : "down"} ${usd(Math.abs(dayChange))} on the day)` : ""}. Started at $100,000 (${pct(((total - 100000) / 100000) * 100)}).` : "Portfolio value unavailable from Alpaca at report time.");
  lines.push(`Completed trades so far: ${done.count}${done.smallFills ? ` (${done.smallFills} small fills)` : ""}.`);
  if (quiet) lines.push("Quiet day: no trades opened or closed. Cases looked at and turned down: " + rejected + ".");
  for (const c of closed) {
    const r = c.closed!;
    lines.push(`CLOSED ${c.symbol}: ${r.pnl >= 0 ? "GAIN" : "LOSS"} ${usd(r.pnl)} (${pct(r.returnPct)}; market ${r.marketReturnPct === null ? "n/a" : pct(r.marketReturnPct)}). Why bought: ${c.opened?.headline ?? ""} — ${c.opened?.url ?? ""}`);
  }
  for (const c of opened.filter((c) => c.status === "open")) lines.push(`OPENED ${c.symbol}: ${c.qty} shares. Reason: ${c.opened?.advocate ?? ""} Link: ${c.opened?.url ?? ""}`);
  if (open.length) lines.push(`Holding now: ${open.map((c) => `${c.symbol} (${c.qty})`).join(", ")}. Each is sold by its Day 3 close, and everything by Friday 18 Dec's close.`);
  if (!quiet) lines.push(`Turned down: ${rejected} cases.`);
  if (missedRuns > 0) lines.push(`Missed or failed runs in the last day: ${missedRuns}.`);
  lines.push(`Cost of running the system (AI) over the last day: $${aiCost.toFixed(2)}.`);
  // Window status (owner, 16 Dec): submission today, pilot runs to Friday's close.
  lines.push("");
  lines.push("WINDOW: The course submission was due Wednesday 16 Dec 2026. The pilot keeps running on its own until Friday 18 Dec, 4:00 pm ET (2:30 am IST Saturday), when everything is sold at the close.");
  lines.push("Reports for Monday 14 and Tuesday 15 Dec and Wednesday daytime were not sent: that was the build window, before the system went live on Wednesday 16 Dec.");
  lines.push("Expected volume: with three sessions left and a 70/100 pass mark, expect a handful of well-supported trades, not 20. The system will not lower its bar to reach a count.");
  lines.push("");
  lines.push("GRADING READINESS");
  const ready = readiness(p);
  for (const r of ready) lines.push(`${r.done ? "[done]" : r.needsFriday ? "[after Friday's close]" : "[not yet]"} ${r.check}`);
  lines.push("Dashboard: " + (process.env.PUBLIC_URL ?? "(link set at deploy)"));
  if (process.env.INBOUND_ADDRESS) lines.push("Rule changes by email go to: " + process.env.INBOUND_ADDRESS);

  const text = [title, "", ...lines].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:16px;color:#14161a;line-height:1.5">
<h1 style="font-size:18px;margin:0 0 12px">${esc(title)}</h1>
${lines.map((l) => `<p style="margin:0 0 10px;font-size:15px">${linkify(esc(l)).replace(/^(CLOSED|OPENED|GAIN|LOSS)/, "<strong>$1</strong>").replace(/ (GAIN|LOSS) /, " <strong>$1</strong> ")}</p>`).join("\n")}
</div>`;
  return { subject: title, text, html, quiet };
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function linkify(s: string) {
  return s.replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1" style="color:#1f4fd1">$1</a>');
}

/** Section 12 checks: which are proven now, and which can only be proven by Friday's close. */
export function readiness(p: Portfolio) {
  const real = p.cases.filter((c) => c.orders.some((o) => !o.dryRun));
  const filled = real.some((c) => c.orders.some((o) => o.filled > 0));
  const closedReal = p.cases.filter((c) => c.status === "closed" && c.closed);
  const cleanRuns = p.runs.filter((r) => !r.note.startsWith("ERROR")).length;
  return [
    { check: "Paper account only; broker address checked on every call", done: true, needsFriday: false },
    { check: "Ledger replays the same way every time (tests)", done: true, needsFriday: false },
    { check: "Scheduled runs are happening", done: cleanRuns > 0, needsFriday: false },
    { check: "At least one real paper order placed and filled", done: filled, needsFriday: false },
    { check: "Ledger matches Alpaca to the cent (no audit flags)", done: filled && p.auditFlags.length === 0, needsFriday: false },
    { check: "An emailed rule change applied and confirmed", done: p.ruleChanges.length > 0, needsFriday: false },
    { check: "A closed case updated source trust", done: closedReal.length > 0 && Object.keys(p.trust).length > 0, needsFriday: closedReal.length === 0 },
    { check: "A full session with nobody touching the system", done: false, needsFriday: true },
    { check: "Everything sold at Friday's close; final value from Alpaca", done: false, needsFriday: true },
  ];
}
