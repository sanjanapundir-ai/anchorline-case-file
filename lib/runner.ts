// One scheduled run. Order of work follows D12: exits, trims and syncing first (never
// blocked), then new buys (blocked by any doubt).
import { LIMIT_BUFFER_PCT, MAX_CASES_PER_RUN, assertPaper, ordersEnabled, type RuleSet, fallbackSellMin, lateGapMin } from "./config";
import * as broker from "./broker";
import * as db from "./db";
import { replay, type CaseView, type LedgerEvent, type Portfolio } from "./ledger";
import { collect, htmlToText, openEvidence, openLink, type Candidate } from "./clerk";
import { advocate, challenger, exitCheck } from "./ai";
import { hostOf, consistencyMark, entryMark, freshnessMark, planBuy, quoteFound, rankCases, reentryAllowed, scoreCase, sizePct, sourceMark, trimQty, type Marks } from "./judge";
import { dayN, isRegularHours, minutesSinceOpen, nyDate, nyParts, previousClose, type Calendar } from "./time";
import { isWrong, trustStatus } from "./trust";

type Log = string[];

/**
 * CLS_MODE: "cls", "market", or "auto" (default). In auto, the first time Alpaca paper refuses a
 * closing-auction order the ledger records it, and every later Day 3 exit is a 3:30 pm ET market sell.
 */
let clsRefused = false;
const clsMode = () => {
  const m = process.env.CLS_MODE ?? "auto";
  if (m === "market") return "market";
  if (m === "cls") return "cls";
  return clsRefused ? "market" : "cls";
};

async function rec(ev: LedgerEvent) {
  await db.append(ev);
}

function exitDate(c: CaseView, cal: Calendar, rules: RuleSet): string {
  const opened = nyDate(new Date(c.openedAt!));
  const openDay = cal.includes(opened) ? opened : cal.find((d) => d > opened) ?? opened;
  let d = dayN(openDay, rules.maxHoldDays, cal);
  if (rules.finalCloseDate < d) d = rules.finalCloseDate;
  if (rules.exitBy && rules.exitBy < d) d = rules.exitBy;
  return d;
}

async function syncOrders(p: Portfolio, rules: RuleSet, now: Date, log: Log) {
  const live = p.cases.flatMap((c) => c.orders.filter((o) => !o.done && !o.dryRun).map((o) => ({ c, o })));
  if (live.length === 0) return;
  // 1. Record each individual fill from Alpaca's activity feed (exact qty and price per fill).
  const earliest = new Date(Math.min(...live.map(({ o }) => new Date(o.at).getTime())) - 60_000);
  const all = await broker.fills(earliest);
  for (const { c, o } of live) {
    for (const f of all.filter((x) => x.order_id === o.orderId && !o.fillIds.includes(x.id))) {
      await rec({ type: "order_filled", caseId: c.caseId, orderId: o.orderId, side: f.side, qty: Number(f.qty), price: Number(f.price), fillId: f.id });
      log.push(`${c.symbol}: ${f.side} filled ${f.qty} @ ${f.price}`);
    }
  }
  // 2. Order status: finished orders, and the unfilled-buy timeout (D7).
  for (const { c, o } of live) {
    const st = await broker.getOrder(o.orderId);
    const finished = ["filled", "canceled", "expired", "rejected", "done_for_day"].includes(st.status);
    if (finished && st.status !== "filled") await rec({ type: "order_canceled", caseId: c.caseId, orderId: o.orderId, reason: st.status });
    if (!finished && o.purpose === "buy") {
      const ageMin = (now.getTime() - new Date(o.at).getTime()) / 60000;
      if (ageMin >= rules.unfilledTimeoutMin) {
        await broker.cancelOrder(o.orderId).catch(() => null);
        await rec({ type: "order_canceled", caseId: c.caseId, orderId: o.orderId, reason: `unfilled after ${rules.unfilledTimeoutMin} min` });
        log.push(`${c.symbol}: buy cancelled at ${rules.unfilledTimeoutMin} min (${st.filled_qty} filled)`);
      }
    }
  }
}

async function closeFinished(p: Portfolio, log: Log) {
  for (const c of p.cases) {
    if (c.status !== "open") continue;
    const pending = c.orders.some((o) => !o.done && !o.dryRun);
    if (pending) continue;
    if (c.boughtQty === 0) {
      await rec({ type: "case_dropped", caseId: c.caseId, reason: "unfilled" });
      log.push(`${c.symbol}: dropped, unfilled`);
      continue;
    }
    if (c.qty > 0) continue;
    const pnl = c.sellProceeds - c.buyCost;
    const returnPct = (pnl / c.buyCost) * 100;
    let marketReturnPct: number | null = null;
    try {
      const a = await broker.priceAt("SPY", new Date(c.openedAt!));
      const b = await broker.priceAt("SPY", new Date());
      if (a && b) marketReturnPct = ((b - a) / a) * 100;
    } catch {}
    const lastExit = [...c.orders].reverse().find((o) => o.side === "sell");
    const exitReason = lastExit?.purpose === "exit" ? "reason_broke" : lastExit?.purpose === "cls" ? "day3" : lastExit?.purpose ?? "day3";
    await rec({ type: "case_closed", caseId: c.caseId, exitReason, pnl, returnPct, marketReturnPct });
    await rec({ type: "trust_updated", trustKey: c.opened!.trustKey, caseId: c.caseId, wrong: isWrong(returnPct, marketReturnPct) });
    log.push(`${c.symbol}: closed ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}`);
  }
}

async function sell(c: CaseView, qty: number, purpose: "exit" | "trim" | "cls", log: Log) {
  // D7: cancel any queued close order first, so we never sell twice.
  for (const o of c.orders) {
    if (!o.done && !o.dryRun && o.side === "sell") {
      await broker.cancelOrder(o.orderId).catch(() => null);
      await rec({ type: "order_canceled", caseId: c.caseId, orderId: o.orderId, reason: `replaced by ${purpose}` });
    }
  }
  const id = `${c.caseId}-${purpose}-${Date.now()}`;
  const order = purpose === "cls" ? await broker.closeSell(c.symbol, qty, id) : await broker.marketSell(c.symbol, qty, id);
  await rec({ type: "order_submitted", caseId: c.caseId, orderId: order.id, side: "sell", qty, orderType: purpose === "cls" ? "market/cls" : "market", purpose });
  log.push(`${c.symbol}: ${purpose} sell ${qty}`);
}

async function exits(p: Portfolio, rules: RuleSet, cal: Calendar, now: Date, equity: number, log: Log, aiOk: { value: boolean }) {
  const today = nyDate(now);
  const mins = nyParts(now).minutesOfDay;
  const open = isRegularHours(now, cal);
  for (const c of p.cases) {
    if (c.status !== "open" || c.qty <= 0) continue;
    const xd = exitDate(c, cal, rules);
    const queuedSell = c.orders.find((o) => !o.done && !o.dryRun && o.side === "sell");

    // Missed exit date: sell now (D12: exits are never blocked).
    if (today > xd && open) {
      if (!queuedSell || queuedSell.purpose === "cls") await sell(c, c.qty, "exit", log);
      continue;
    }
    if (today === xd && open) {
      // Queue the closing-auction sell on the FIRST run of Day 3, so a late or missed run near the
      // close can't make us miss it. Alpaca refuses cls orders after 3:50 pm ET.
      if (clsMode() === "cls" && mins < 15 * 60 + 48) {
        if (!queuedSell || (queuedSell.purpose === "cls" && queuedSell.qty !== c.qty)) {
          try {
            await sell(c, c.qty, "cls", log);
          } catch (e) {
            log.push(`${c.symbol}: cls refused (${(e as Error).message.slice(0, 80)}), market sell from ${fmtMin(fallbackSellMin())} ET`);
            if ((process.env.CLS_MODE ?? "auto") === "auto" && !clsRefused) {
              clsRefused = true;
              await rec({ type: "cls_unsupported", reason: (e as Error).message.slice(0, 300) });
            }
          }
        }
      }
      // Fallback (D13): in market mode, or if no cls order is queued, sell at the fallback time.
      const queuedNow = c.orders.find((o) => !o.done && !o.dryRun && o.side === "sell");
      const marketDue = mins >= fallbackSellMin() && (clsMode() === "market" || queuedNow?.purpose !== "cls");
      if (marketDue && !(queuedNow && queuedNow.purpose === "exit")) await sell(c, c.qty, "exit", log);
    }
    // Trim above the cap (D6)
    if (open) {
      const q = await broker.quote(c.symbol).catch(() => null);
      if (q?.last) {
        const n = trimQty(c.qty, q.last, equity, rules);
        if (n > 0 && n < c.qty) await sell(c, n, "trim", log);
      }
    }
    // Reason broke (D8): new facts on a held stock
    if (open && aiOk.value && c.opened) {
      const items = await broker.news(new Date(Math.max(new Date(c.openedAt!).getTime(), now.getTime() - 60 * 60 * 1000)), [c.symbol]).catch(() => []);
      for (const it of items) {
        if (await db.newsSeen(`exit:${c.caseId}:${it.id}`)) continue;
        if (!it.url) continue;
        const [origLink, fresh] = await Promise.all([openLink(c.opened.url), openEvidence({ url: it.url, copy: it.content ? htmlToText(it.content) : null, primaryLink: null })]);
        if (!fresh.opens) continue;
        // If the original page now blocks us, the quotes filed with the case stand in for it.
        const orig = origLink.opens ? origLink : { opens: true, text: [c.opened.advocate, ...(c.opened.quotes ?? [])].join(" ") };
        try {
          const r = await exitCheck(c.symbol, c.opened.advocate, orig.text, `${it.headline}\n${fresh.text}`);
          await rec({ type: "ai_cost", purpose: "exit-check", caseId: c.caseId, ...r.usage });
          if (r.out.breaksReason && quoteFound(r.out.quoteOld, orig.text) && quoteFound(r.out.quoteNew, `${it.headline} ${fresh.text}`)) {
            await rec({ type: "exit_flagged", caseId: c.caseId, note: `reason broke: ${r.out.note} (${it.url})`, quotes: [r.out.quoteOld, r.out.quoteNew] });
            await sell(c, c.qty, "exit", log);
            break;
          }
        } catch (e) {
          aiOk.value = false;
          log.push(`AI unavailable for exit check: ${(e as Error).message.slice(0, 80)}`);
        }
      }
    }
  }
}

function buyWindowOpen(now: Date, cal: Calendar, rules: RuleSet, p: Portfolio): string | null {
  const today = nyDate(now);
  const mins = nyParts(now).minutesOfDay;
  if (!isRegularHours(now, cal)) return "market closed";
  if (today > rules.lastBuyDate) return "after the last buy date (D13)";
  if (today === rules.lastBuyDate && mins >= Number(rules.fridayCutoffEt.slice(0, 2)) * 60 + Number(rules.fridayCutoffEt.slice(3))) return "after the final-day cutoff (D13)";
  if (mins >= 15 * 60 + 30) return "too close to the close";
  if (minutesSinceOpen(now) < rules.noTradeFirstMinutes) return "inside the no-trade window (D11)";
  if (rules.maxNewTradesPerDay !== null) {
    const n = p.cases.filter((c) => c.opened && !c.opened.dryRun && c.openedAt && nyDate(new Date(c.openedAt)) === today).length;
    if (n >= rules.maxNewTradesPerDay) return "daily trade cap reached (D11)";
  }
  return null;
}

async function newCases(p: Portfolio, rules: RuleSet, cal: Calendar, now: Date, acct: { equity: number; cash: number }, log: Log, aiOk: { value: boolean }) {
  const blocked = buyWindowOpen(now, cal, rules, p);
  if (blocked) {
    log.push(`no new buys: ${blocked}`);
    return;
  }
  const prevClose = previousClose(now, cal);
  const today = nyDate(now);
  const held = Object.keys(p.positions);
  const pendingBuyCash = p.cases.flatMap((c) => c.orders.filter((o) => !o.done && !o.dryRun && o.side === "buy").map((o) => (o.qty - o.filled) * (c.opened?.limitPrice ?? 0))).reduce((a, b) => a + b, 0);
  const problems: string[] = [];
  const cands = (await collect(prevClose, problems)).filter((c) => c.publishedAt > prevClose);
  log.push(...problems);

  const fresh: Candidate[] = [];
  for (const c of cands) {
    if (rules.bannedSymbols.includes(c.symbol) || held.includes(c.symbol)) continue;
    if (p.cases.some((x) => (x.status === "open" || x.status === "dry") && x.symbol === c.symbol && x.openedAt && nyDate(new Date(x.openedAt)) === today)) continue;
    const lastClosed = p.cases.filter((x) => x.symbol === c.symbol && x.closedAt).sort((a, b) => b.closedAt!.localeCompare(a.closedAt!))[0];
    if (!reentryAllowed({ lastExitAt: lastClosed ? new Date(lastClosed.closedAt!) : null, lastExitDate: lastClosed ? nyDate(new Date(lastClosed.closedAt!)) : null, today, publishedAt: c.publishedAt })) continue;
    if (trustStatus(p.trust[`${c.source}|${c.kind}`]).suspended) continue;
    if (await db.newsSeen(c.newsId)) continue;
    fresh.push(c);
    if (fresh.length >= MAX_CASES_PER_RUN) break;
  }

  type Judged = { via: string; c: Candidate; score: number; publishedAt: string; text: string; marks: Marks; adv: string; chal: string; quotes: string[]; move: number | null; last: number; caseId: string };
  const passed: Judged[] = [];
  for (const c of fresh) {
    const caseId = `${today}-${c.symbol}-${c.newsId.slice(-8).replace(/[^A-Za-z0-9]/g, "")}`;
    const reject = async (score: number, reasons: string[], adv?: string, chal?: string) => {
      await rec({ type: "case_rejected", caseId, symbol: c.symbol, source: c.source, kind: c.kind, url: c.url ?? "", headline: c.headline, publishedAt: c.publishedAt.toISOString(), score, reasons, advocate: adv, challenger: chal });
      log.push(`${c.symbol}: rejected (${reasons.join("; ")})`);
    };
    const link = await openEvidence(c);
    if (link.via === "primary-in-article" && link.url) {
      c.url = link.url;
      c.source = hostOf(link.url);
    }
    if (!link.opens) {
      await reject(0, ["no link that opens (D2)"]);
      continue;
    }
    const q = await broker.quote(c.symbol).catch(() => ({ bid: null, ask: null, last: null }));
    if (!q.last) {
      await reject(0, ["price missing (D12)"]);
      continue;
    }
    if (!aiOk.value) break;
    const move = await broker.moveSince(c.symbol, c.publishedAt, q.last).catch(() => null);
    let adv, chal;
    try {
      adv = await advocate({ symbol: c.symbol, headline: c.headline, url: c.url!, kind: c.kind }, link.text, null);
      await rec({ type: "ai_cost", purpose: "advocate", caseId, ...adv.usage });
      chal = await challenger({ symbol: c.symbol, headline: c.headline }, link.text, adv.out.reason, move);
      await rec({ type: "ai_cost", purpose: "challenger", caseId, ...chal.usage });
    } catch (e) {
      aiOk.value = false; // D12: AI down, no new cases this run
      log.push(`AI unavailable: ${(e as Error).message.slice(0, 80)}`);
      break;
    }
    const challengerText = `${link.text} ${move === null ? "" : `${move >= 0 ? "+" : ""}${move.toFixed(1)}%`}`;
    const marks: Marks = {
      source: sourceMark(c.url, link.opens, link.via),
      attribution: adv.out.attribution,
      consistency: consistencyMark(adv.out.factualClash.found ? adv.out.factualClash : null),
      freshness: freshnessMark(c.publishedAt, prevClose),
      materiality: adv.out.materiality,
      specificity: adv.out.specificity,
      direction: adv.out.direction,
      challenger: { level: chal.out.verdict === "stands" ? 10 : chal.out.verdict === "weakened" ? 5 : 0, quote: chal.out.quote },
      entry: entryMark(q.bid, q.ask),
      ruleFit: { level: 10 },
    };
    // The challenger mark is the one place where a number (the move) may stand in for a quote.
    const s = scoreCase(marks, challengerText);
    const pass = c.backup ? rules.backupPassMark : rules.passMark;
    const reasons: string[] = [];
    if (adv.out.injectionAttempt) reasons.push("source text tried to instruct the system (logged, ignored)");
    if (s.failedGates.length) reasons.push(`failed gate: ${s.failedGates.join(", ")}`);
    if (s.total < pass) reasons.push(`score ${s.total} below pass mark ${pass}`);
    if (s.failedGates.length || s.total < pass) {
      await reject(s.total, reasons, adv.out.reason, chal.out.argument);
      continue;
    }
    passed.push({ via: link.via, c, score: s.total, publishedAt: c.publishedAt.toISOString(), text: link.text, marks, adv: adv.out.reason, chal: `${chal.out.verdict}: ${chal.out.argument}`, quotes: [adv.out.materiality.quote, chal.out.quote], move, last: q.last, caseId });
  }

  let committed = pendingBuyCash;
  for (const j of rankCases(passed)) {
    const size = sizePct(j.score, rules, j.c.backup ? rules.backupPassMark : rules.passMark);
    const plan = planBuy({ sizePct: size, equity: acct.equity, cash: acct.cash, pendingBuyCash: committed, lastPrice: j.last, limitBufferPct: LIMIT_BUFFER_PCT, rules, heldSymbols: held, symbol: j.c.symbol });
    if (!plan.ok) {
      await rec({ type: "case_rejected", caseId: j.caseId, symbol: j.c.symbol, source: j.c.source, kind: j.c.kind, url: j.c.url ?? "", headline: j.c.headline, publishedAt: j.publishedAt, score: j.score, reasons: plan.reasons, advocate: j.adv, challenger: j.chal });
      continue;
    }
    const dry = !ordersEnabled();
    await rec({
      type: "case_opened", caseId: j.caseId, symbol: j.c.symbol, source: j.c.source, kind: j.c.kind, url: j.c.url!, headline: j.c.headline, publishedAt: j.publishedAt,
      score: j.score, scores: Object.fromEntries(Object.entries(j.marks).map(([k, v]) => [k, v.level])), sizePct: size, plannedQty: plan.qty, limitPrice: plan.limitPrice,
      advocate: j.adv, challenger: j.chal, quotes: j.quotes, moveSinceNewsPct: j.move, trustKey: `${j.c.source}|${j.c.kind}`, dryRun: dry, backup: j.c.backup, evidenceVia: j.via,
    });
    if (dry) {
      log.push(`${j.c.symbol}: PASSED ${j.score}, orders off, would buy ${plan.qty} @ ${plan.limitPrice}`);
      continue;
    }
    const order = await broker.limitBuy(j.c.symbol, plan.qty, plan.limitPrice, `${j.caseId}-buy`);
    await rec({ type: "order_submitted", caseId: j.caseId, orderId: order.id, side: "buy", qty: plan.qty, orderType: "limit", purpose: "buy", limitPrice: plan.limitPrice });
    committed += plan.qty * plan.limitPrice;
    held.push(j.c.symbol);
    log.push(`${j.c.symbol}: BUY ${plan.qty} @ ${plan.limitPrice} (score ${j.score}, size ${size.toFixed(1)}%)`);
  }
}

export async function runOnce(opts: { executionId: string; scheduledAt: Date; now?: Date }) {
  assertPaper(process.env.ALPACA_BASE_URL);
  const now = opts.now ?? new Date();
  const log: Log = [];
  if (!(await db.firstTimeExecution(opts.executionId))) return { skipped: "duplicate execution" };
  const holder = `${opts.executionId}-${Math.random().toString(36).slice(2)}`;
  if (!(await db.takeLock("run", holder, 280))) return { skipped: "another run holds the lock" };
  let lateFlag = false;
  try {
    const before = replay(await db.allEntries());
    clsRefused = before.clsUnsupported;
    const late = isLate(now, opts.scheduledAt, before.runs.at(-1)?.at ?? null);
    // Buy-only account (D5): ask Alpaca to refuse any short sale. Idempotent, so every run.
    if (ordersEnabled() && !before.openingSet) {
      const [a0, pos0] = await Promise.all([broker.account(), broker.positions()]);
      if ((pos0 as unknown[]).length) throw new Error("Paper account holds positions the ledger doesn't know: close them before switching orders on");
      await rec({ type: "opening_balance", cash: Number(a0.cash), note: "Alpaca paper cash when orders were switched on" });
    }
    if (ordersEnabled()) await broker.setNoShorting().catch((e) => log.push(`no_shorting not set: ${(e as Error).message.slice(0, 80)}`));
    const rules = await db.currentRules();
    lateFlag = late;
    const from = new Date(now.getTime() - 20 * 86400000).toISOString().slice(0, 10);
    const to = new Date(now.getTime() + 20 * 86400000).toISOString().slice(0, 10);
    const cal = await broker.calendar(from, to);
    let p = replay(await db.allEntries());
    await syncOrders(p, rules, now, log);
    p = replay(await db.allEntries());
    await closeFinished(p, log);
    p = replay(await db.allEntries());
    const a = await broker.account();
    const acct = { equity: Number(a.equity), cash: Number(a.cash) };
    const aiOk = { value: true };
    await exits(p, rules, cal, now, acct.equity, log, aiOk);
    if (late) log.push("run is late: no new buys (D12)");
    else {
      p = replay(await db.allEntries());
      await newCases(p, rules, cal, now, acct, log, aiOk);
    }
    if (ordersEnabled()) {
      const flags = await reconcileWithAlpaca();
      for (const f of flags) await rec(f);
      if (flags.length) log.push(`AUDIT: ${flags.map((f) => `${f.check} off by ${f.diff.toFixed(2)}`).join("; ")}`);
    }
    await rec({ type: "run", executionId: opts.executionId, scheduledAt: opts.scheduledAt.toISOString(), late, note: log.join(" | ").slice(0, 2000) });
    return { ok: true, late, log };
  } catch (e) {
    await rec({ type: "run", executionId: opts.executionId, scheduledAt: opts.scheduledAt.toISOString(), late: lateFlag, note: `ERROR: ${(e as Error).message}`.slice(0, 2000) }).catch(() => null);
    throw e;
  } finally {
    await db.releaseLock("run", holder).catch(() => null);
  }
}

type AuditFlag = Extract<LedgerEvent, { type: "audit_flag" }>;

/** Pure comparison, so it can be tested: any difference above $0.00 (or one share) is flagged. */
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

/** Section 12: the ledger must match Alpaca. Runs at the end of every run with orders on. */
export async function reconcileWithAlpaca(): Promise<AuditFlag[]> {
  const p = replay(await db.allEntries());
  const [a, pos] = await Promise.all([broker.account(), broker.positions()]);
  return compareWithAlpaca(p, {
    cash: Number(a.cash),
    equity: Number(a.equity),
    positions: (pos as { symbol: string; qty: string; market_value: string }[]).map((x) => ({ symbol: x.symbol, qty: Number(x.qty), market_value: Number(x.market_value) })),
  });
}

/**
 * D12 "more than 30 minutes late". Vercel doesn't tell a path target its intended time, so a run
 * counts as late if its own slot is >30 min old, or if, during market hours, the previous run was
 * more than 30 minutes ago (runs were missed), or no run has happened yet today after 10:00 ET.
 */
export function isLate(now: Date, scheduledAt: Date, prevRunAt: string | null): boolean {
  if ((now.getTime() - scheduledAt.getTime()) / 60000 > lateGapMin()) return true;
  const p = nyParts(now);
  if (p.minutesOfDay < 9 * 60 + 30 || p.minutesOfDay >= 16 * 60) return false;
  if (!prevRunAt) return false;
  const prev = new Date(prevRunAt);
  if (nyDate(prev) !== p.date) return p.minutesOfDay > 10 * 60;
  return (now.getTime() - prev.getTime()) / 60000 > lateGapMin();
}

const fmtMin = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} pm`;
