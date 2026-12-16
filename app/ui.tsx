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
    <header className="sticky top-0 z-20 border-b border-rule bg-paper/85 backdrop-blur">
      {state.mode === "sample" && (
        <p className="bg-ink px-4 py-2 text-center text-sm text-paper">Sample data for design review. These are made-up companies and trades, not the pilot.</p>
      )}
      {state.mode === "not-connected" && (
        <p className="bg-loss px-4 py-2 text-center text-sm text-black">The records database isn&apos;t connected yet, so there is nothing to show. Set DATABASE_URL in Vercel.</p>
      )}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
        <Link href={`/${q}`} className="flex items-center gap-3 no-underline">
          <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-accent text-sm font-extrabold text-black">AC</span>
          <span>
            <span className="block text-[15px] font-bold leading-tight text-ink">Anchorline Capital</span>
            <span className="block text-sm leading-tight text-ink-soft">The Case File, a paper-trading pilot</span>
          </span>
        </Link>
        <div className="ml-auto"><Status state={state} /></div>
      </div>
      <nav aria-label="Views" className="mx-auto flex max-w-6xl">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={here === t.key ? "page" : undefined}
            className={`relative flex-1 whitespace-nowrap px-2 py-3.5 text-center text-[15px] no-underline transition-colors hover:bg-white/5 ${here === t.key ? "font-bold text-ink" : "text-ink-soft"}`}
          >
            {t.label}
            {here === t.key && <span aria-hidden className="absolute bottom-0 left-1/2 h-1 w-14 -translate-x-1/2 rounded-full bg-accent" />}
          </Link>
        ))}
      </nav>
      <p className="border-t border-rule px-4 py-1.5 text-center text-[13px] text-ink-soft">
        Course submission: Wed 16 Dec 2026. The pilot runs on its own until Fri 18 Dec, 4:00 pm ET (2:30 am IST), then sells everything at the close.
        {state.inbound ? <> Rule changes by email: <span className="font-medium text-ink">{state.inbound}</span></> : null}
      </p>
    </header>
  );
}

export function ReconPill({ state }: { state: ViewState }) {
  const r = state.recon.status;
  const look = r === "exact" ? "border-gain text-gain" : r === "flagged" ? "border-loss bg-loss text-black" : "border-rule text-ink-soft";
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
    <div className="rounded-2xl border border-dashed border-rule bg-sheet px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-prose text-ink-soft">{children}</p>
    </div>
  );
}

export function fmtBoth(d: Date) {
  const ny = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(d);
  return `${ny} ET · ${fmtTime(d)}`;
}
