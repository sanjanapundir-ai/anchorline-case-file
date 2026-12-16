import { loadState, START } from "@/lib/view";
import { Masthead } from "../ui";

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
  const status = s.mode !== "live" && s.mode !== "sample" ? "NOT CONNECTED" : !s.ordersOn ? "DRY RUN" : lastRunMin !== null && lastRunMin < 20 ? "ON TIME" : "IDLE";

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
        </div>
      </main>
    </>
  );
}
