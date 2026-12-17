// Rules from DECISIONS.md. Numbers an email may change (D11-B) live in RuleSet;
// everything else here is locked.

export const PAPER_URL = "https://paper-api.alpaca.markets";
export const DATA_URL = "https://data.alpaca.markets";
export const MODEL = "claude-sonnet-5-5"; // D14
export const GEMINI_MODEL = "gemini-pro-latest"; // D16: used when GEMINI_API_KEY is set; override with GEMINI_MODEL. Cost shown uses the Sonnet price below as an estimate.

// Sonnet 5.5 list price, USD per million tokens (Anthropic pricing reference, Nov 2026).
export const PRICE_IN = 2;
export const PRICE_OUT = 10;

export type RuleSet = {
  version: number;
  capPct: number; // single-stock cap (D6, D11: 3..10)
  minSizePct: number; // D6 / D11: 3..10
  maxSizePct: number;
  cashReservePct: number; // D6 / D11: 5..25
  maxHoldDays: number; // D7 / D11: 1..3
  unfilledTimeoutMin: number; // D7 / D11: 5..30
  passMark: number; // rubric pass mark (provisional, section 6)
  backupPassMark: number; // stricter bar for backup signals (D1, provisional)
  bannedSymbols: string[]; // D11-C
  bannedSectors: string[];
  maxNewTradesPerDay: number | null;
  noTradeFirstMinutes: number; // D11-C no-trade window after the open
  exitBy: string | null; // D11-C: ISO date; close everything before this date
  reportTimeIst: string; // D11-C: "HH:MM" IST
  fridayCutoffEt: string; // D13
  lastBuyDate: string; // D13: last date new buys are allowed (ET)
  finalCloseDate: string; // D13: everything sold at this date's close (ET)
};

export const DEFAULT_RULES: RuleSet = {
  version: 1,
  capPct: 10,
  minSizePct: 5,
  maxSizePct: 8,
  cashReservePct: 10,
  maxHoldDays: 3,
  unfilledTimeoutMin: 15,
  passMark: 70,
  backupPassMark: 80,
  bannedSymbols: [],
  bannedSectors: [],
  maxNewTradesPerDay: null,
  noTradeFirstMinutes: 0,
  exitBy: null,
  reportTimeIst: "19:00",
  fridayCutoffEt: "14:00",
  lastBuyDate: "2026-12-18",
  finalCloseDate: "2026-12-18",
};

// D11-B bounds. Brief ceilings (10% cap, 3-day hold) can only be tightened.
export const BOUNDS = {
  capPct: [3, 10],
  minSizePct: [3, 10],
  maxSizePct: [3, 10],
  cashReservePct: [5, 25],
  maxHoldDays: [1, 3],
  unfilledTimeoutMin: [5, 30],
} as const;

export const TRIM_GAP_PCT = 0.5; // trim back to cap - 0.5 (D6)
export const LATE_RUN_MIN = 30; // D12
export const MAX_CASES_PER_RUN = 4; // D14: stay inside the 300 s function limit
export const LIMIT_BUFFER_PCT = 0.5; // D7

export const PRIMARY_HOSTS = [
  "sec.gov",
  "fda.gov",
  "ftc.gov",
  "justice.gov",
  "businesswire.com",
  "prnewswire.com",
  "globenewswire.com",
];

export function assertPaper(url: string | undefined): string {
  const u = (url ?? PAPER_URL).replace(/\/+$/, "");
  if (u !== PAPER_URL) {
    throw new Error(
      `Refusing to start: broker address must be ${PAPER_URL} (section 11). Got something else.`,
    );
  }
  return u;
}

export function ordersEnabled(): boolean {
  return process.env.ORDERS_ENABLED === "on";
}

/** "hobby" (15-minute schedules with up to 15 minutes of drift) until the owner upgrades; then set SCHEDULE_PLAN=pro. */
export const schedulePlan = (): "hobby" | "pro" => (process.env.SCHEDULE_PLAN === "pro" ? "pro" : "hobby");
/** Day 3 market-sell fallback time, minutes after midnight ET (D13). */
export const fallbackSellMin = () => 15 * 60 + 30; // 3:30 pm ET, retried every run until flat
/** A gap between runs longer than this (minutes) means runs were missed (D12). */
export const lateGapMin = () => LATE_RUN_MIN + (schedulePlan() === "hobby" ? 15 : 0);
