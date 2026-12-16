// One scheduled run. Order of work follows D12: exits, trims and syncing first (never
// blocked), then new buys (blocked by any doubt).
import { LATE_RUN_MIN, LIMIT_BUFFER_PCT, MAX_CASES_PER_RUN, assertPaper, ordersEnabled, type RuleSet } from "./config";
import * as broker from "./broker";
import * as db from "./db";
import { replay, type CaseView, type LedgerEvent, type Portfolio } from "./ledger";
import { collect, openLink, type Candidate } from "./clerk";
import { advocate, challenger, exitCheck } from "./ai";
import { consistencyMark, entryMark, freshnessMark, planBuy, quoteFound, rankCases, reentryAllowed, scoreCase, sizePct, sourceMark, trimQty, type Marks } from "./judge";
import { dayN, isRegularHours, minutesSinceOpen, nyDate, nyInstant, nyParts, previousClose, type Calendar } from "./time";
import { isWrong, trustStatus } from "./trust";

type Log = string[];

const clsMode = () => (process.env.CLS_MODE === "market" ? "market" : "cls");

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
  for (const c of p.cases) {
    for (const o of c.orders) {
      if (o.done || o.dryRun) continue;
      const live = await broker.getOrder(o.orderId);
      const filled = Number(live.filled_qty);
      if (filled > o.filled) {
        await rec({ type: "order_filled", caseId: c.caseId, orderId: o.orderId, side: o.side as "buy" | "sell", qty: filled - o.filled, price: Number(live.filled_avg_price) });
        log.push(`${c.symbol}: ${o.side} filled ${filled - o.filled}`);
      }
      const finished = ["filled", "canceled", "expired", "rejected", "done_for_day"].includes(live.status);
      if (finished && live.status !== "filled") {
        await rec({ type: "order_canceled", caseId: c.caseId, orderId: o.orderId, reason: live.status });
      }
      // D7: cancel an unfilled (or part-filled) buy after the timeout
      if (!finished && o.purpose === "buy") {
        const ageMin = (now.getTime() - new Date(o.at).getTime()) / 60000;
        if (ageMin >= rules.unfilledTimeoutMin) {
          await broker.cancelOrder(o.orderId).catch(() => null);
          await rec({ type: "order_canceled", caseId: c.caseId, orderId: o.orderId, reason: `unfilled after ${rules.unfilledTimeoutMin} min` });
          log.push(`${c.symbol}: buy cancelled at ${rules.unfilledTimeoutMin} min (${filled} filled)`);
        }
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
      if (clsMode() === "cls" && mins < 15 * 60 + 45) {
        if (!queuedSell || (queuedSell.purpose === "cls" && queuedSell.qty !== c.qty)) {
          try {
            await sell(c, c.qty, "cls", log);
          } catch (e) {
            log.push(`${c.symbol}: cls refused (${(e as Error).message.slice(0, 80)}), will market-sell at 3:30 pm ET`);
          }
        }
      }
      // Fallback (D13): in market mode, sell at 3:30 pm ET. In cls mode, sell at 3:45 pm ET
      // only if no cls order is queued (e.g. paper refused it).
      const marketDue = clsMode() === "market" ? mins >= 15 * 60 + 30 : mins >= 15 * 60 + 45 && queuedSell?.purpose !== "cls";
      const fresh = c.orders.find((o) => !o.done && !o.dryRun && o.side === "sell");
      if (marketDue && !(fresh && fresh.purpose === "exit")) await sell(c, c.qty, "exit", log);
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
        const [orig, fresh] = await Promise.all([openLink(c.opened.url), openLink(it.url)]);
        if (!fresh.opens) continue;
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
  const cands = (await collect(prevClose)).filter((c) => c.publishedAt > prevClose);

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

  type Judged = { c: Candidate; score: number; publishedAt: string; text: string; marks: Marks; adv: string; chal: string; quotes: string[]; move: number | null; last: number; caseId: string };
  const passed: Judged[] = [];
  for (const c of fresh) {
    const caseId = `${today}-${c.symbol}-${c.newsId.slice(-8).replace(/[^A-Za-z0-9]/g, "")}`;
    const reject = async (score: number, reasons: string[], adv?: string, chal?: string) => {
      await rec({ type: "case_rejected", caseId, symbol: c.symbol, source: c.source, kind: c.kind, url: c.url ?? "", headline: c.headline, publishedAt: c.publishedAt.toISOString(), score, reasons, advocate: adv, challenger: chal });
      log.push(`${c.symbol}: rejected (${reasons.join("; ")})`);
    };
    const link = await openLink(c.url);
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
      source: sourceMark(c.url, link.opens),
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
    passed.push({ c, score: s.total, publishedAt: c.publishedAt.toISOString(), text: link.text, marks, adv: adv.out.reason, chal: `${chal.out.verdict}: ${chal.out.argument}`, quotes: [adv.out.materiality.quote, chal.out.quote], move, last: q.last, caseId });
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
      advocate: j.adv, challenger: j.chal, quotes: j.quotes, moveSinceNewsPct: j.move, trustKey: `${j.c.source}|${j.c.kind}`, dryRun: dry, backup: j.c.backup,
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
  const late = (now.getTime() - opts.scheduledAt.getTime()) / 60000 > LATE_RUN_MIN;
  try {
    const rules = await db.currentRules();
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
    await rec({ type: "run", executionId: opts.executionId, scheduledAt: opts.scheduledAt.toISOString(), late, note: log.join(" | ").slice(0, 2000) });
    return { ok: true, late, log };
  } catch (e) {
    await rec({ type: "run", executionId: opts.executionId, scheduledAt: opts.scheduledAt.toISOString(), late, note: `ERROR: ${(e as Error).message}`.slice(0, 2000) }).catch(() => null);
    throw e;
  } finally {
    await db.releaseLock("run", holder).catch(() => null);
  }
}

export { nyInstant };
