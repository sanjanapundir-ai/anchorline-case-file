// Reports, inbound email and the outside check's actions.
import * as broker from "./broker";
import * as db from "./db";
import { replay } from "./ledger";
import { buildReport } from "./report";
import { bareAddress, getReceived, isAutomatic, isGenuine, send, underDailyLimit } from "./email";
import { readRuleEmail } from "./ai";
import { applyChange, type ProposedChange } from "./judge";
import { nyParts } from "./time";

const REPORT_TO = () => process.env.REPORT_TO ?? "squad_1@pg27.mesaschool.co";

export function istDate(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

function sentToday(p: ReturnType<typeof replay>) {
  const today = istDate();
  return p.sends.filter((s) => istDate(new Date(s.at)) === today).length;
}

export async function sendReport(kind: "evening" | "fallback" | "final") {
  const p = replay(await db.allEntries());
  const today = istDate();
  if (kind !== "final" && p.reports.some((r) => r.date === today && (r.kind === "evening" || r.kind === "fallback"))) return { skipped: "already sent today" };
  if (!underDailyLimit(sentToday(p), "report")) return { skipped: "daily send limit" };
  let equity: number | null = null;
  let lastEquity: number | null = null;
  try {
    const a = await broker.account();
    equity = Number(a.equity);
    lastEquity = Number(a.last_equity);
  } catch {}
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const missedRuns = p.runs.filter((r) => new Date(r.at).getTime() > dayAgo && (r.late || r.note.startsWith("ERROR"))).length;
  const r = buildReport({ p, equity, lastEquity, dateIst: today, missedRuns, kind });
  await send({ to: REPORT_TO(), subject: r.subject, html: r.html, text: r.text });
  await db.append({ type: "report_sent", date: today, kind, to: REPORT_TO() });
  return { sent: r.subject };
}

export async function alertOwner(subject: string, text: string) {
  const to = process.env.OWNER_ALERT_EMAIL;
  if (!to) return;
  const p = replay(await db.allEntries());
  if (!underDailyLimit(sentToday(p), "reply")) return;
  await send({ to, subject: `[Anchorline alert] ${subject}`, text, html: `<pre style="font-family:monospace">${text.replace(/</g, "&lt;")}</pre>` });
  await db.append({ type: "email_sent", to, purpose: "alert" });
}

/** D11: every inbound email. Data only; the AI proposes, code checks and applies. */
export async function handleInbound(emailId: string) {
  const e = await getReceived(emailId);
  const { genuine, checks } = isGenuine(e);
  const auto = isAutomatic(e);
  const body = (e.text ?? (e.html ?? "").replace(/<[^>]+>/g, " ")).slice(0, 10_000);
  let outcome = "";
  let reply: string | null = null;

  if (auto) {
    outcome = "automatic message: logged, no reply";
  } else if (!genuine) {
    outcome = `not genuine (${Object.entries(checks).map(([k, v]) => `${k}=${v}`).join(", ")}): rules untouched`;
    reply = bareAddress(e.from) === (process.env.RULES_FROM ?? "squad_1@pg27.mesaschool.co").toLowerCase()
      ? `We received your email but could not verify it (${Object.entries(checks).map(([k, v]) => `${k}: ${v}`).join(", ")}). No rules were changed.`
      : null; // never reply to an impostor's address
  } else {
    let rules = await db.currentRules();
    const proposal = await readRuleEmail(e.subject, body);
    await db.append({ type: "ai_cost", purpose: "email", ...proposal.usage });
    const applied: string[] = [];
    const refused: string[] = [];
    if (proposal.out.vague || !proposal.out.isRuleChange || proposal.out.changes.length === 0) {
      outcome = `no rule change applied: ${proposal.out.summary}`;
      reply = `Thanks. We read this as: "${proposal.out.summary}". It isn't a specific rule change we can apply, so the rules are unchanged. Could you restate it as a specific change (for example "lower the single-stock cap to 7%" or "no new trades in TSLA")?`;
    } else {
      for (const ch of proposal.out.changes) {
        const change = toChange(ch);
        if (!change) {
          refused.push(`${ch.kind} ${ch.field} ${ch.value}: not understood`);
          continue;
        }
        const before = rules;
        const res = applyChange(rules, change);
        if (!res.ok) {
          refused.push(`${describe(change)}: ${res.why}`);
          continue;
        }
        rules = res.rules;
        const diff = Object.fromEntries(Object.entries(rules).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((before as Record<string, unknown>)[k])));
        const prev = Object.fromEntries(Object.keys(diff).map((k) => [k, (before as Record<string, unknown>)[k]]));
        await db.append({ type: "rules_changed", version: rules.version, before: prev, after: diff, emailId, effectiveAt: new Date().toISOString() });
        applied.push(`${describe(change)} (rules v${rules.version}, from now)`);
      }
      outcome = `applied: ${applied.join("; ") || "none"}; refused: ${refused.join("; ") || "none"}`;
      reply = [applied.length ? `Applied: ${applied.join("; ")}.` : "", refused.length ? `Not applied: ${refused.join("; ")}.` : ""].filter(Boolean).join("\n");
    }
  }
  await db.append({ type: "email_logged", emailId, from: e.from, subject: e.subject, genuine, outcome, checks });
  if (reply) {
    const p = replay(await db.allEntries());
    if (underDailyLimit(sentToday(p), "reply")) {
      await send({ to: REPORT_TO(), subject: `Re: ${e.subject}`, text: reply, html: `<p>${reply.replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`, headers: e.message_id ? { "In-Reply-To": e.message_id, References: e.message_id } : undefined });
      await db.append({ type: "email_sent", to: REPORT_TO(), purpose: "reply", inReplyTo: e.message_id });
    }
  }
  return { genuine, outcome };
}

function toChange(ch: { kind: string; field: string; value: string }): ProposedChange | null {
  const n = Number(ch.value.replace(/[%\s]/g, ""));
  switch (ch.kind) {
    case "number":
      return ch.field === "none" || !Number.isFinite(n) ? null : { kind: "number", field: ch.field as never, value: n };
    case "ban_symbol":
      return { kind: "ban_symbol", value: ch.value.trim().toUpperCase() };
    case "ban_sector":
      return { kind: "ban_sector", value: ch.value };
    case "max_trades_per_day":
      return Number.isInteger(n) ? { kind: "max_trades_per_day", value: n } : null;
    case "no_trade_first_minutes":
      return Number.isInteger(n) ? { kind: "no_trade_first_minutes", value: n } : null;
    case "exit_by":
      return { kind: "exit_by", value: ch.value.trim() };
    case "report_time_ist":
      return { kind: "report_time_ist", value: ch.value.trim() };
  }
  return null;
}

function describe(c: ProposedChange) {
  return c.kind === "number" ? `${c.field} → ${c.value}` : `${c.kind.replace(/_/g, " ")} → ${c.value}`;
}

/** D12: the outside check. Restart a missed run, send a fallback report, alert the owner. */
export async function watchdog(runNow: () => Promise<unknown>) {
  const p = replay(await db.allEntries());
  const now = new Date();
  const ny = nyParts(now);
  const actions: string[] = [];
  const lastRun = p.runs.at(-1);
  const sinceRun = lastRun ? (now.getTime() - new Date(lastRun.at).getTime()) / 60000 : Infinity;
  const weekday = !["Sat", "Sun"].includes(ny.weekday);
  const marketish = weekday && ny.minutesOfDay >= 9 * 60 + 30 && ny.minutesOfDay < 16 * 60;
  // Top-up run: GitHub calls every 5 minutes in US hours, so the system runs about every 5-10
  // minutes even on Vercel Hobby (15-minute schedules). The run lock stops double runs.
  if (marketish && sinceRun > 8) {
    actions.push(`last run ${Number.isFinite(sinceRun) ? Math.round(sinceRun) : "never"} min ago: running now`);
    try {
      await runNow();
    } catch (e) {
      actions.push(`run failed: ${(e as Error).message.slice(0, 120)}`);
    }
    if (sinceRun > 25) await alertOwner("missed runs", actions.join("\n"));
  }
  // Fallback report: if by 19:45 IST on a weekday no report went out, send one.
  const ist = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(now);
  const get = (t: string) => ist.find((x) => x.type === t)?.value ?? "";
  const istMin = Number(get("hour")) * 60 + Number(get("minute"));
  const istWeekday = !["Sat", "Sun"].includes(get("weekday"));
  if (istWeekday && istMin >= 19 * 60 + 45 && istMin < 23 * 60) {
    const today = istDate(now);
    if (!p.reports.some((r) => r.date === today)) {
      const r = await sendReport("fallback");
      actions.push(`fallback report: ${JSON.stringify(r)}`);
      await alertOwner("evening report was missing", actions.join("\n"));
    }
  }
  // The outside check leaves a mark each time, so the owner's board can show it is alive.
  await db.append({ type: "heartbeat", source: "github", actions }).catch(() => null);
  return { actions, lastRunMinutesAgo: Number.isFinite(sinceRun) ? Math.round(sinceRun) : null };
}
