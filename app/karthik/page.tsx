import { RUBRIC } from "@/lib/judge";
import type { CaseView } from "@/lib/ledger";
import { loadState, money } from "@/lib/view";
import { buildReport } from "@/lib/report";
import { Empty, GainLoss, Masthead, fmtTime } from "../ui";

export const dynamic = "force-dynamic";

const VERDICT: Record<CaseView["status"], { label: string; tone: string }> = {
  open: { label: "Bought, holding", tone: "border-accent text-accent" },
  closed: { label: "Bought, closed", tone: "border-ink text-ink" },
  rejected: { label: "Turned down", tone: "border-ink-soft text-ink-soft" },
  dropped: { label: "Passed, never filled", tone: "border-ink-soft text-ink-soft" },
  dry: { label: "Passed, orders off", tone: "border-accent text-accent" },
  pending: { label: "Pending", tone: "border-ink-soft text-ink-soft" },
};

function Stamp({ status }: { status: CaseView["status"] }) {
  const v = VERDICT[status];
  return <span className={`inline-block rounded-full border px-3 py-0.5 text-sm font-bold ${v.tone}`}>{v.label}</span>;
}

function CaseRow({ c }: { c: CaseView }) {
  const o = c.opened;
  const r = c.rejected;
  const headline = o?.headline ?? r?.headline ?? c.symbol;
  const url = o?.url ?? r?.url;
  const score = o?.score ?? r?.score ?? 0;
  const forText = o?.advocate ?? r?.advocate;
  const againstText = o?.challenger ?? r?.challenger;
  return (
    <li className="border-b border-rule last:border-b-0">
      <details className="group">
        <summary className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 px-5 py-4 hover:bg-paper md:grid-cols-[11rem_5rem_1fr_auto]">
          <div className="order-1 md:order-none"><Stamp status={c.status} /></div>
          <div className="order-3 text-lg font-bold md:order-none">{c.symbol}</div>
          <div className="order-4 col-span-2 md:order-none md:col-span-1">
            <p className="font-medium leading-snug">{headline}</p>
            <p className="mt-1 text-sm text-ink-soft">
              Score <span className="num font-semibold text-ink">{score}</span>/100
              {c.openedAt && <> · filed {fmtTime(new Date(c.openedAt))}</>}
              {c.smallFill && <> · small fill</>}
            </p>
          </div>
          <div className="order-2 text-right md:order-none">
            {c.closed ? <GainLoss value={c.closed.pnl} pct={c.closed.returnPct} /> : c.status === "open" ? <span className="num text-sm text-ink-soft">{c.qty} shares held</span> : null}
            <span className="mt-1 block text-sm text-accent group-open:hidden">Open the case</span>
            <span className="mt-1 hidden text-sm text-accent group-open:block">Close the case</span>
          </div>
        </summary>

        <div className="grid gap-4 bg-paper px-5 pb-6 pt-2 md:grid-cols-2">
          <section aria-label="Case for buying" className="rounded-2xl border border-rule bg-sheet p-4">
            <h4 className="font-semibold text-gain">For: the Advocate</h4>
            <p className="mt-2 text-[15px] leading-relaxed">{forText ?? "No argument was made: the case stopped before the Advocate."}</p>
            {url && (
              <p className="mt-3 text-sm">
                Evidence: <a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace(/^www\./, "")}</a>
                {o?.publishedAt && <span className="text-ink-soft">, published {fmtTime(new Date(o.publishedAt))}</span>}
              </p>
            )}
          </section>
          <section aria-label="Case against buying" className="rounded-2xl border border-rule bg-sheet p-4">
            <h4 className="font-semibold text-loss">Against: the Challenger</h4>
            <p className="mt-2 text-[15px] leading-relaxed">{againstText ?? "No challenge recorded."}</p>
            {o?.moveSinceNewsPct != null && (
              <p className="mt-3 text-sm text-ink-soft">
                Price move since the news: <span className="num font-semibold text-ink">{o.moveSinceNewsPct >= 0 ? "+" : "−"}{Math.abs(o.moveSinceNewsPct).toFixed(1)}%</span>
              </p>
            )}
          </section>
          <section aria-label="The Judge" className="rounded-2xl border border-rule bg-sheet p-4 md:col-span-2">
            <h4 className="font-semibold">The Judge (plain code)</h4>
            {r && (
              <ul className="mt-2 list-disc pl-5 text-sm">
                {r.reasons.map((x) => <li key={x}>{x}</li>)}
              </ul>
            )}
            {o && (
              <>
                <ul className="mt-3 grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
                  {RUBRIC.map((item) => {
                    const lvl = o.scores[item.key] ?? 0;
                    return (
                      <li key={item.key} className="text-xs">
                        <div className="flex justify-between gap-2"><span>{item.label}{item.gate ? " (gate)" : ""}</span><span className="num">{(item.weight * lvl) / 10}/{item.weight}</span></div>
                        <div className="mt-0.5 h-1.5 rounded bg-rule"><div className="h-1.5 rounded bg-ink" style={{ width: `${lvl * 10}%` }} /></div>
                      </li>
                    );
                  })}
                </ul>
                <p className="num mt-3 text-sm">Size {o.sizePct.toFixed(1)}% · planned {o.plannedQty} shares at up to {money(o.limitPrice, 2)}</p>
              </>
            )}
            {c.orders.length > 0 && (
              <ol className="mt-3 space-y-1 border-t border-rule pt-3 text-xs text-ink-soft">
                {c.orders.map((x) => (
                  <li key={x.orderId} className="num">
                    {fmtTime(new Date(x.at))}: {x.purpose} {x.side} {x.filled}/{x.qty}{x.dryRun ? " (dry run)" : ""}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </details>
    </li>
  );
}

export default async function Karthik({ searchParams }: PageProps<"/karthik">) {
  const sample = (await searchParams).sample === "1";
  const s = await loadState({ sample });
  const cases = [...s.p.cases].filter((c) => c.status !== "pending").sort((a, b) => (b.openedAt ?? "").localeCompare(a.openedAt ?? ""));
  const traded = cases.filter((c) => c.status === "open" || c.status === "closed");
  const closed = cases.filter((c) => c.status === "closed");
  const realised = closed.reduce((a, c) => a + (c.closed?.pnl ?? 0), 0);
  const costDays = Object.entries(s.p.aiCostByDay).sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <>
      <Masthead here="karthik" state={s} sample={sample} />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">Case files</h1>
        <p className="mt-2 max-w-[65ch] text-ink-soft">Each case shows the verdict first. Open one to see the evidence for and against side by side, the Judge&apos;s marks, and every order sent.</p>

        <dl className="num mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule md:grid-cols-5">
          {[
            [`Portfolio (${s.equitySource === "alpaca" ? "Alpaca" : "ledger"})`, money(s.equity)],
            ["Cash kept", `${money(s.cash)} · ${s.cashPct.toFixed(1)}%`, s.cashPct - s.rules.cashReservePct >= 0 ? `${(s.cashPct - s.rules.cashReservePct).toFixed(1)} pts above the ${s.rules.cashReservePct}% floor` : `below the ${s.rules.cashReservePct}% floor`],
            ["Completed trades", `${s.trades.count}`, s.trades.smallFills ? `${s.trades.smallFills} filled under 50%` : "none filled under 50%"],
            ["Turned down", String(cases.filter((c) => c.status === "rejected").length)],
            ["AI cost today", `$${s.costToday.toFixed(2)}`, `Sonnet 5.5 · $${s.costTotal.toFixed(2)} so far`],
          ].map(([k, v, sub]) => (
            <div key={k} className="bg-sheet p-4">
              <dt className="text-sm text-ink-soft">{k}</dt>
              <dd className="mt-1 text-xl font-bold">{v}</dd>
              {sub && <dd className="mt-0.5 text-xs text-ink-soft">{sub}</dd>}
            </div>
          ))}
        </dl>

        <section aria-label="Rules in force" className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-rule bg-sheet px-4 py-3 text-sm">
          <span className="font-semibold">Rules v{s.p.rulesVersion}</span>
          <span>Cap <b className="num">{s.rules.capPct}%</b> a stock</span>
          <span>Trim back to <b className="num">{(s.rules.capPct - 0.5).toFixed(1)}%</b></span>
          <span>Size <b className="num">{s.rules.minSizePct}–{Math.min(s.rules.maxSizePct, s.rules.capPct - 0.5)}%</b></span>
          <span>Hold up to <b className="num">{s.rules.maxHoldDays}</b> trading days</span>
          <span>Friday buys until <b>2:00 pm ET</b></span>
          <span>Short selling <b className={s.noShorting ? "text-gain" : s.noShorting === false ? "text-loss" : ""}>{s.noShorting === null ? "not checked" : s.noShorting ? "blocked" : "ALLOWED"}</b></span>
          {s.p.ruleChanges.at(-1) && (
            <span className="text-ink-soft">Last email change: {Object.entries(s.p.ruleChanges.at(-1)!.after).map(([k, v]) => `${k} → ${v}`).join(", ")}, {fmtTime(new Date(s.p.ruleChanges.at(-1)!.at))}</span>
          )}
        </section>

        <section aria-labelledby="pos-h" className="mt-8">
          <h2 id="pos-h" className="text-lg font-semibold">Open positions</h2>
          {s.holdings.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">Nothing held right now.</p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-2xl border border-rule bg-sheet">
              <table className="num w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-soft">
                    <th className="px-4 py-2 font-normal">Stock</th><th className="font-normal">Bought</th><th className="font-normal">Hold day</th>
                    <th className="text-right font-normal">Weight</th><th className="text-right font-normal">Not yet sold</th><th className="px-4 font-normal">Sells</th><th className="pr-4 font-normal">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {s.holdings.map((h) => (
                    <tr key={h.c.caseId} className="border-t border-rule align-top">
                      <td className="px-4 py-2.5"><b>{h.symbol}</b><span className="block text-xs text-ink-soft">{h.qty} sh @ {money(h.entryPrice, 2)}</span></td>
                      <td className="py-2.5">{h.openedOn}</td>
                      <td className="py-2.5">Day {h.holdDay} of {s.rules.maxHoldDays}</td>
                      <td className={`py-2.5 text-right ${h.weightPct > s.rules.capPct - 0.5 ? "text-loss" : ""}`}>{h.weightPct.toFixed(1)}%</td>
                      <td className="py-2.5 text-right"><GainLoss value={h.pnl} pct={h.pnlPct} /></td>
                      <td className="px-4 py-2.5">{h.exitOn}<span className="block text-xs text-ink-soft">{h.exitPlan}</span></td>
                      <td className="max-w-[16rem] py-2.5 pr-4">{h.url ? <a href={h.url} target="_blank" rel="noreferrer">{new URL(h.url).hostname.replace(/^www\./, "")}</a> : "—"}<span className="block truncate text-xs text-ink-soft">{h.headline}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <details className="mt-3 rounded-2xl border border-rule bg-sheet">
            <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium text-accent">Preview tonight&apos;s evening report</summary>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap border-t border-rule px-4 py-3 font-sans text-[13px] leading-relaxed">{buildReport({ p: s.p, equity: s.equity, lastEquity: s.lastEquity, dateIst: new Date().toISOString().slice(0, 10), missedRuns: 0, kind: "evening" }).text}</pre>
          </details>
        </section>
        {closed.length > 0 && (
          <p className="mt-3 text-sm text-ink-soft">
            Closed cases together: <GainLoss value={realised} /> across {closed.length}, {closed.filter((c) => (c.closed?.pnl ?? 0) < 0).length} of them losses.
          </p>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
          <section aria-labelledby="cases-h">
            <h2 id="cases-h" className="sr-only">All cases</h2>
            {cases.length === 0 ? (
              <Empty title="No cases filed yet">Cases appear here from the first run in US market hours (8:00 pm IST). Each news item that reaches the Judge is filed, including the ones turned down.</Empty>
            ) : (
              <ul className="overflow-hidden rounded-2xl border border-rule bg-sheet">{cases.map((c) => <CaseRow key={c.caseId} c={c} />)}</ul>
            )}
            {traded.length === 0 && cases.length > 0 && <p className="mt-3 text-sm text-ink-soft">No case has passed the Judge yet. Turning cases down is the system working: a trade without a good reason is worse than no trade.</p>}
          </section>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-rule bg-sheet p-4">
              <h2 className="font-semibold">Cost of running the system</h2>
              <p className="mt-1 text-sm text-ink-soft">AI calls (Advocate, Challenger, exit checks, emails) at list price.</p>
              {costDays.length === 0 ? <p className="mt-3 text-sm">No AI calls yet.</p> : (
                <table className="num mt-3 w-full text-sm">
                  <tbody>
                    {costDays.map(([d, v]) => (
                      <tr key={d} className="border-t border-rule"><td className="py-1.5">{d}</td><td className="py-1.5 text-right font-semibold">${v.toFixed(2)}</td></tr>
                    ))}
                    <tr className="border-t-2 border-ink"><td className="py-1.5">Total</td><td className="py-1.5 text-right font-bold">${s.costTotal.toFixed(2)}</td></tr>
                  </tbody>
                </table>
              )}
              <p className="mt-2 text-xs text-ink-soft">Hosting: Vercel Pro $20/month and free-plan database and email, not included above.</p>
            </section>

            <section className="rounded-2xl border border-rule bg-sheet p-4">
              <h2 className="font-semibold">Rule changes by email</h2>
              {s.p.emails.length === 0 ? <p className="mt-2 text-sm text-ink-soft">No emails received yet.</p> : (
                <ul className="mt-2 space-y-3">
                  {s.p.emails.map((e) => (
                    <li key={e.emailId} className="text-sm">
                      <p className="font-medium">{e.genuine ? "✓ Genuine" : "✕ Refused"}: {e.subject}</p>
                      <p className="text-ink-soft">{e.outcome}</p>
                      <p className="text-xs text-ink-soft">{fmtTime(new Date(e.at))}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-rule bg-sheet p-4">
              <h2 className="font-semibold">Source trust</h2>
              <p className="mt-1 text-sm text-ink-soft">Every source starts at 0.50 and moves 0.05 × the trade&apos;s outcome, kept between 0.20 and 0.85. It only breaks ties between cases that pass.</p>
              {s.trust.length === 0 ? <p className="mt-2 text-sm">No closed cases yet.</p> : (
                <table className="num mt-3 w-full text-sm">
                  <thead><tr className="text-left text-xs text-ink-soft"><th className="font-normal">Source</th><th className="text-right font-normal">Trust</th><th className="text-right font-normal">Losses/closed</th></tr></thead>
                  <tbody>
                    {s.trust.map((t) => (
                      <tr key={t.key} className="border-t border-rule">
                        <td className="py-1.5">{t.key}</td>
                        <td className="py-1.5 text-right font-semibold">{t.score.toFixed(2)}</td>
                        <td className="py-1.5 text-right">{t.wrong}/{t.closed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
