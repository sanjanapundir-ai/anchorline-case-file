import Link from "next/link";
import type { ViewState } from "@/lib/view";

export function Masthead({ here, state, sample }: { here: "home" | "karthik" | "family" | "owner"; state: ViewState; sample: boolean }) {
  const q = sample ? "?sample=1" : "";
  const tabs = [
    { key: "karthik", href: `/karthik${q}`, label: "Case files" },
    { key: "family", href: `/family${q}`, label: "Family passbook" },
    { key: "owner", href: `/owner${q}`, label: "Owner's board" },
  ] as const;
  return (
    <header className="border-b border-rule bg-sheet">
      {state.mode === "sample" && (
        <p className="bg-ink px-4 py-2 text-center text-sm text-paper">Sample data for design review. These are made-up companies and trades, not the pilot.</p>
      )}
      {state.mode === "not-connected" && (
        <p className="bg-loss px-4 py-2 text-center text-sm text-white">The records database isn&apos;t connected yet, so there is nothing to show. Set DATABASE_URL in Vercel.</p>
      )}
      <p className="border-b border-rule bg-paper px-4 py-1.5 text-center text-[13px] text-ink-soft">
        Course submission: Wed 16 Dec 2026. The pilot runs on its own until Fri 18 Dec, 4:00 pm ET (2:30 am IST), then sells everything at the close.
        {state.inbound ? <> Rule changes by email: <span className="font-medium text-ink">{state.inbound}</span></> : null}
      </p>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4">
        <Link href={`/${q}`} className="mr-auto no-underline">
          <span className="block text-[15px] font-semibold text-ink">Anchorline Capital</span>
          <span className="block text-sm text-ink-soft">The Case File, a paper-trading pilot</span>
        </Link>
        <nav aria-label="Views" className="flex w-full flex-wrap gap-1 sm:w-auto">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={here === t.key ? "page" : undefined}
              className={`whitespace-nowrap rounded px-2.5 py-2 text-sm no-underline sm:px-3 ${here === t.key ? "bg-ink text-paper" : "text-ink hover:bg-paper"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <Status state={state} />
      </div>
    </header>
  );
}

export function ReconPill({ state }: { state: ViewState }) {
  const r = state.recon.status;
  const look = r === "exact" ? "border-gain text-gain" : r === "flagged" ? "border-loss bg-loss text-white" : "border-rule text-ink-soft";
  const word = r === "exact" ? "Ledger matches Alpaca" : r === "flagged" ? "Ledger differs from Alpaca" : "Ledger not yet checked";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${look}`} title="Section 12: the ledger is compared with Alpaca after every run">
      <span aria-hidden>{r === "exact" ? "✓" : r === "flagged" ? "!" : "○"}</span>
      {word}
    </span>
  );
}

export function Status({ state }: { state: ViewState }) {
  const last = state.lastRunAt ? new Date(state.lastRunAt) : null;
  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
    <ReconPill state={state} />
    <p className="text-sm text-ink-soft">
      <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${state.ordersOn ? "bg-gain" : "bg-ink-soft"}`} aria-hidden />
      {state.ordersOn ? "Orders on (paper account)" : "Orders off: dry run"}
      {last && <span className="block text-xs">Last run {fmtTime(last)}</span>}
    </p>
    </div>
  );
}

export function GainLoss({ value, pct, size = "md" }: { value: number; pct?: number; size?: "md" | "lg" }) {
  const up = value > 0;
  const flat = Math.abs(value) < 0.005;
  const word = flat ? "Flat" : up ? "Gain" : "Loss";
  const glyph = flat ? "◆" : up ? "▲" : "▼";
  const color = flat ? "text-ink-soft" : up ? "text-gain" : "text-loss";
  return (
    <span className={`num whitespace-nowrap font-semibold ${color} ${size === "lg" ? "text-2xl" : ""}`}>
      <span aria-hidden>{glyph} </span>
      {word} {value < 0 ? "−" : up ? "+" : ""}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}
      {pct !== undefined && <span className="font-normal"> ({pct >= 0 ? "+" : "−"}{Math.abs(pct).toFixed(2)}%)</span>}
    </span>
  );
}

export function fmtTime(d: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(d) + " IST";
}

export function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(d);
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded border border-dashed border-rule bg-sheet px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-prose text-ink-soft">{children}</p>
    </div>
  );
}

export function fmtBoth(d: Date) {
  const ny = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(d);
  return `${ny} ET · ${fmtTime(d)}`;
}
