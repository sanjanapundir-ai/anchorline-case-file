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
  lines.push("Dashboard: " + (process.env.PUBLIC_URL ?? "(link set at deploy)"));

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
