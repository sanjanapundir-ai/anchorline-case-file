import { loadState, START } from "@/lib/view";
import { Masthead, fmtBoth, fmtTime } from "../ui";

export const dynamic = "force-dynamic";

function Flaps({ text, start = 0, tone = "ink" }: { text: string; start?: number; tone?: "ink" | "gain" | "loss" }) {
  const color = tone === "gain" ? "text-[#7fd6a0]" : tone === "loss" ? "text-[#ff9b85]" : "text-flap-ink";
  return (
    <span className="inline-flex gap-[3px]" aria-hidden>
      {[...text].map((ch, i) => (
        <span
          key={i}
          className={`flap relative grid h-[1.45em] w-[0.86em] place-items-center rounded-[3px] bg-flap font-bold ${color} shadow-[inset_0_-1px_0_rgba(0,0,0,.45)]`}
          style={{ animationDelay: `${(start + i) * 28}ms` }}
        >
          <span className="absolute inset-x-0 top-1/2 h-px bg-black/50" />
          {ch === " " ? " " : ch}
        </span>
      ))}
    </span>
  );
}

export default async function Owner({ searchParams }: PageProps<"/owner">) {
  const sample = (await searchParams).sample === "1";
  const s = await loadState({ sample });
  const pct = ((s.equity - START) / START) * 100;
  const today = s.lastEquity ? s.equity - s.lastEquity : null;
  const holding = s.p.cases.filter((c) => c.status === "open" && c.qty > 0).length;
  const lastRunMin = s.lastRunMinutesAgo;
  const lastRun = s.p.runs.at(-1);
  const failed = s.p.runs.filter((r) => r.note.startsWith("ERROR"));
  const fallbacks = s.p.reports.filter((r) => r.kind === "fallback");
  const recentCases = [...s.p.cases].filter((c) => c.status !== "pending").sort((a, b) => (b.openedAt ?? "").localeCompare(a.openedAt ?? "")).slice(0, 5);
  const status = s.mode !== "live" && s.mode !== "sample" ? "NOT CONNECTED" : !s.ordersOn ? "DRY RUN" : lastRunMin !== null && lastRunMin < 25 ? "ON TIME" : "IDLE";

  const dollars = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
  const rows: { label: string; value: string; tone: "ink" | "gain" | "loss"; say: string }[] = [
    { label: "Portfolio", value: dollars(s.equity).padStart(9), tone: "ink", say: `Portfolio value ${dollars(s.equity)}` },
    { label: "Since start", value: `${pct > 0 ? "▲+" : pct < 0 ? "▼-" : " "}${Math.abs(pct).toFixed(2)}%`.padStart(9), tone: pct > 0 ? "gain" : pct < 0 ? "loss" : "ink", say: `${pct >= 0 ? "Up" : "Down"} ${Math.abs(pct).toFixed(2)} percent since the start` },
    { label: "Today", value: today === null ? "      --" : `${today > 0 ? "▲+" : today < 0 ? "▼-" : " "}${dollars(today)}`.padStart(9), tone: today === null || today === 0 ? "ink" : today > 0 ? "gain" : "loss", say: today === null ? "Today's change unavailable" : `${today >= 0 ? "Up" : "Down"} ${dollars(today)} today` },
    { label: "Trades done", value: `${s.trades.count} / 20`.padStart(9), tone: "ink", say: `${s.trades.count} completed trades of a 20 target` },
    { label: "Holding", value: String(holding).padStart(9), tone: "ink", say: `${holding} positions open` },
  ];

  return (
    <>
      <Masthead here="owner" state={s} sample={sample} />
      <main className="min-h-[calc(100dvh-80px)] bg-board px-5 py-10 text-flap-ink">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/15 pb-4">
            <h1 className="text-2xl font-bold tracking-tight">Anchorline pilot</h1>
            <p className="text-lg">
              <span className="sr-only">System status: {status}</span>
              <Flaps text={status} tone={status === "ON TIME" ? "gain" : status === "NOT CONNECTED" ? "loss" : "ink"} />
            </p>
          </div>
          <dl className="mt-6 divide-y divide-white/10">
            {rows.map((r, i) => (
              <div key={r.label} className="grid grid-cols-1 items-center gap-2 py-5 md:grid-cols-[14rem_1fr]">
                <dt className="text-lg text-white/70">{r.label}</dt>
                <dd className="text-[clamp(1.6rem,5vw,3.4rem)] leading-none">
                  <span className="sr-only">{r.say}</span>
                  <Flaps text={r.value} start={i * 9} tone={r.tone} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-white/60">Started with $100,000 of practice money on 14 December. Everything is sold at the close on Friday 18 December.</p>

          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            <section aria-labelledby="ops-h" className="rounded-2xl border border-white/15 p-5">
              <h2 id="ops-h" className="font-semibold">Scheduler and outside check</h2>
              <dl className="num mt-3 space-y-2.5 text-sm">
                <div><dt className="text-white/55">Last run</dt><dd>{lastRun ? fmtBoth(new Date(lastRun.at)) : "none yet"}</dd></div>
                <div><dt className="text-white/55">Run took</dt><dd>{lastRun?.durationMs ? `${(lastRun.durationMs / 1000).toFixed(1)} s of 300 s allowed` : "not recorded"}{lastRun?.late ? " · late: no new buys" : ""}</dd></div>
                <div><dt className="text-white/55">Run lock</dt><dd>{s.lockBusy === null ? "not checked" : s.lockBusy ? "held: a run is in progress" : "free"}</dd></div>
                <div><dt className="text-white/55">GitHub check (every 10 min, :07 :17 …)</dt><dd>{s.heartbeatAt ? `last seen ${fmtTime(new Date(s.heartbeatAt))}` : "not seen yet"}</dd></div>
                <div><dt className="text-white/55">Runs that failed</dt><dd>{failed.length}{failed.at(-1) ? ` · last: ${failed.at(-1)!.note.slice(7, 90)}` : ""}</dd></div>
                <div><dt className="text-white/55">Fallback reports</dt><dd>{fallbacks.length ? fallbacks.map((r) => r.date).join(", ") : "none needed"}</dd></div>
              </dl>
            </section>

            <section aria-labelledby="rec-h" className="rounded-2xl border border-white/15 p-5">
              <h2 id="rec-h" className="font-semibold">
                Ledger vs Alpaca{" "}
                <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${s.recon.status === "exact" ? "bg-[#7fd6a0] text-board" : s.recon.status === "flagged" ? "bg-[#ff9b85] text-board" : "bg-white/15"}`}>
                  {s.recon.status === "exact" ? "exact match" : s.recon.status === "flagged" ? "difference flagged" : "not checked"}
                </span>
              </h2>
              {s.recon.rows.length === 0 ? (
                <p className="mt-3 text-sm text-white/60">{s.recon.status === "exact" ? "No differences recorded after the last run." : "Checked after every run once orders are on and the Alpaca keys are set."}</p>
              ) : (
                <table className="num mt-3 w-full text-sm">
                  <thead><tr className="text-left text-xs text-white/55"><th className="font-normal">Check</th><th className="text-right font-normal">Ledger</th><th className="text-right font-normal">Alpaca</th></tr></thead>
                  <tbody>
                    {s.recon.rows.map((r) => (
                      <tr key={r.check} className="border-t border-white/10">
                        <td className="py-1.5">{r.ok ? "✓ " : "! "}{r.check}</td>
                        <td className="py-1.5 text-right">{r.ledger}</td>
                        <td className={`py-1.5 text-right ${r.ok ? "" : "text-[#ff9b85]"}`}>{r.alpaca}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="mt-3 text-xs text-white/50">Fills come from Alpaca&apos;s own fill records, one line per fill. Any difference above $0.00 is flagged.</p>
            </section>

            <section aria-labelledby="aud-h" className="rounded-2xl border border-white/15 p-5">
              <h2 id="aud-h" className="font-semibold">Audit trail</h2>
              <h3 className="mt-3 text-xs text-white/55">Latest cases (full argument in Case files)</h3>
              <ul className="num mt-1 space-y-1 text-sm">
                {recentCases.length === 0 && <li className="text-white/60">None yet.</li>}
                {recentCases.map((c) => (
                  <li key={c.caseId} className="flex justify-between gap-3"><span>{c.symbol} · {c.status === "rejected" ? "turned down" : c.status}</span><span>{c.opened?.score ?? c.rejected?.score ?? 0}/100</span></li>
                ))}
              </ul>
              <h3 className="mt-4 text-xs text-white/55">Rule emails (SPF / DKIM / DMARC)</h3>
              <ul className="mt-1 space-y-1.5 text-sm">
                {s.p.emails.length === 0 && <li className="text-white/60">None received.</li>}
                {s.p.emails.slice(-4).reverse().map((e) => (
                  <li key={e.emailId}>
                    <span className={e.genuine ? "text-[#7fd6a0]" : "text-[#ff9b85]"}>{e.genuine ? "Genuine" : "Refused"}</span>: {e.subject.slice(0, 40)}
                    <span className="block text-xs text-white/55">{e.checks.spf ?? "?"} / {e.checks.dkim ?? "?"} / {e.checks.dmarc ?? "?"} · {e.outcome.slice(0, 60)}</span>
                  </li>
                ))}
              </ul>
              <h3 className="mt-4 text-xs text-white/55">Source trust (starts 0.50)</h3>
              <p className="num mt-1 text-sm">{s.trust.length ? s.trust.map((t) => `${t.key} ${t.score.toFixed(2)}`).join(" · ") : "No closed cases yet."}</p>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
