import { FAMILIES, FAMILY_SHARE, loadState, money, START } from "@/lib/view";
import { Masthead, fmtDate } from "../ui";

export const dynamic = "force-dynamic";

export default async function Family({ searchParams }: PageProps<"/family">) {
  const sample = (await searchParams).sample === "1";
  const s = await loadState({ sample });
  const start = START * FAMILY_SHARE;
  const now = s.equity * FAMILY_SHARE;
  const diff = now - start;

  // Passbook lines: only completed trades, in plain words, oldest first, with a running balance.
  const closed = s.p.cases.filter((c) => c.status === "closed" && c.closed).sort((a, b) => (a.closedAt ?? "").localeCompare(b.closedAt ?? ""));
  const lines = closed.reduce<{ date: string; text: string; share: number; bal: number }[]>((acc, c) => {
    const share = c.closed!.pnl * FAMILY_SHARE;
    const bal = (acc.at(-1)?.bal ?? start) + share;
    return [...acc, { date: fmtDate(new Date(c.closedAt!)), text: `${c.closed!.pnl >= 0 ? "Gain" : "Loss"} on a trade in ${c.symbol}`, share, bal }];
  }, []);
  const holding = s.p.cases.filter((c) => c.status === "open" && c.qty > 0).length;

  return (
    <>
      <Masthead here="family" state={s} sample={sample} />
      <main className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">Your family&apos;s passbook</h1>
        <p className="mt-2 text-ink-soft">Your share of the pilot, written the way a bank passbook is. This is practice money, so nothing here can be lost or withdrawn.</p>

        <section className="mt-8 rounded border-2 border-ink bg-sheet">
          <div className="border-b border-rule px-5 py-6 text-center">
            <p className="text-sm text-ink-soft">Your balance today</p>
            <p className="num mt-1 text-5xl font-extrabold tracking-tight">{money(now)}</p>
            <p className={`num mt-2 text-lg font-semibold ${diff > 0.5 ? "text-gain" : diff < -0.5 ? "text-loss" : "text-ink-soft"}`}>
              {Math.abs(diff) < 0.5 ? "Unchanged since the start" : `${diff > 0 ? "▲ Up" : "▼ Down"} ${money(Math.abs(diff))} since you started with ${money(start)}`}
            </p>
          </div>
          <table className="num w-full text-[15px]">
            <caption className="sr-only">Passbook entries</caption>
            <thead>
              <tr className="text-left text-sm text-ink-soft">
                <th className="px-5 py-2 font-normal">Date</th>
                <th className="py-2 font-normal">What happened</th>
                <th className="py-2 text-right font-normal">Amount</th>
                <th className="px-5 py-2 text-right font-normal">Balance</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-rule">
                <td className="px-5 py-3">14 Dec</td>
                <td className="py-3">Your share placed in the pilot</td>
                <td className="py-3 text-right"></td>
                <td className="px-5 py-3 text-right font-semibold">{money(start)}</td>
              </tr>
              {lines.map((l, i) => (
                <tr key={i} className="border-t border-rule">
                  <td className="px-5 py-3">{l.date}</td>
                  <td className="py-3">{l.text}</td>
                  <td className={`py-3 text-right font-semibold ${l.share >= 0 ? "text-gain" : "text-loss"}`}>{l.share >= 0 ? "+" : "−"}{money(Math.abs(l.share), 2)}</td>
                  <td className="px-5 py-3 text-right font-semibold">{money(l.bal, 2)}</td>
                </tr>
              ))}
              {lines.length === 0 && (
                <tr className="border-t border-rule"><td colSpan={4} className="px-5 py-4 text-ink-soft">No trades have finished yet. Lines appear here when one does, losses as clearly as gains.</td></tr>
              )}
            </tbody>
          </table>
        </section>

        <p className="mt-5 text-ink-soft">
          {holding > 0 ? `Right now ${holding} ${holding === 1 ? "trade is" : "trades are"} still open, so today's balance can still move. ` : ""}
          Every trade is sold within three trading days, and the pilot ends with everything sold on 18 December.
        </p>
        <p className="mt-3 text-sm text-ink-soft">Your share is 1 of {FAMILIES} equal family shares.</p>
      </main>
    </>
  );
}
