import Link from "next/link";
import { loadState, money, signedPct, START } from "@/lib/view";
import { Masthead } from "./ui";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: PageProps<"/">) {
  const sample = (await searchParams).sample === "1";
  const s = await loadState({ sample });
  const q = sample ? "?sample=1" : "";
  const change = ((s.equity - START) / START) * 100;
  const doors = [
    { href: `/karthik${q}`, who: "Karthik, investment head", question: "Can I defend this trade?", what: "Every case, verdict first, with the evidence for and against side by side, and what running the system cost each day." },
    { href: `/family${q}`, who: "A client family", question: "Is our money all right?", what: "A passbook: a few dated lines in plain words and one balance for your family's share." },
    { href: `/owner${q}`, who: "Mr Anand, owner", question: "How are we doing?", what: "A board you can read in five seconds from across the room." },
  ];
  return (
    <>
      <Masthead here="home" state={s} sample={sample} />
      <main className="mx-auto max-w-6xl px-5 py-12">
        <div className="grid gap-10 md:grid-cols-[1.2fr_1fr] md:items-end">
          <div>
            <h1 className="max-w-[18ch] text-4xl font-extrabold leading-[1.08] tracking-tight md:text-5xl">Every trade is filed as a court case.</h1>
            <p className="mt-5 max-w-[60ch] text-lg text-ink-soft">
              A news item is the evidence. One AI argues for buying, a separate AI argues against, and a judge made of plain code decides. Nothing moves until the case is written down.
            </p>
          </div>
          <dl className="num grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule">
            <div className="bg-sheet p-4">
              <dt className="text-sm text-ink-soft">Portfolio value</dt>
              <dd className="mt-1 text-2xl font-bold">{money(s.equity)}</dd>
            </div>
            <div className="bg-sheet p-4">
              <dt className="text-sm text-ink-soft">Since the $100,000 start</dt>
              <dd className={`mt-1 text-2xl font-bold ${change > 0 ? "text-gain" : change < 0 ? "text-loss" : ""}`}>
                <span aria-hidden>{change > 0 ? "▲ " : change < 0 ? "▼ " : ""}</span>
                {signedPct(change)}
              </dd>
            </div>
            <div className="bg-sheet p-4">
              <dt className="text-sm text-ink-soft">Completed trades</dt>
              <dd className="mt-1 text-2xl font-bold">{s.trades.count}</dd>
            </div>
            <div className="bg-sheet p-4">
              <dt className="text-sm text-ink-soft">Cases turned down</dt>
              <dd className="mt-1 text-2xl font-bold">{s.p.cases.filter((c) => c.status === "rejected").length}</dd>
            </div>
          </dl>
        </div>

        <h2 className="mt-16 text-lg font-semibold">Open the view that answers your question</h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {doors.map((d) => (
            <li key={d.href}>
              <Link href={d.href} className="group block h-full rounded-2xl border border-rule bg-sheet p-5 text-ink no-underline transition-colors hover:border-accent">
                <span className="block text-sm text-ink-soft">{d.who}</span>
                <span className="mt-2 block text-xl font-bold group-hover:text-accent">“{d.question}”</span>
                <span className="mt-3 block text-[15px] text-ink-soft">{d.what}</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-14 max-w-[70ch] text-sm text-ink-soft">
          Paper account only, with practice money in Alpaca. Positions open on a specific news event and are sold within three trading days, and no stock goes above 10% of the portfolio.
          {s.equitySource === "alpaca" ? " Portfolio value is read from Alpaca." : " Portfolio value is worked out from the case ledger."}
        </p>
      </main>
    </>
  );
}
