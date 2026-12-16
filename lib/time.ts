// New York clock helpers and trading-day counting (D3, D7, D13).

const NY = "America/New_York";

export function nyParts(d: Date) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: NY,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) % 24;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    hour,
    minute: Number(p.minute),
    minutesOfDay: hour * 60 + Number(p.minute),
    weekday: p.weekday as string,
  };
}

export function nyDate(d: Date): string {
  return nyParts(d).date;
}

/** Wall-clock time in New York on a given date, as a real instant. */
export function nyInstant(date: string, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  // Try both possible offsets (EST -5, EDT -4) and keep the one that round-trips.
  for (const off of [5, 4]) {
    const guess = new Date(`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`);
    guess.setUTCHours(guess.getUTCHours() + off);
    const p = nyParts(guess);
    if (p.date === date && p.hour === h && p.minute === m) return guess;
  }
  throw new Error(`Cannot place ${date} ${hhmm} in New York time`);
}

export type Calendar = string[]; // sorted trading dates, YYYY-MM-DD (from Alpaca /v2/calendar)

/** D3: the previous US close strictly before `now`. */
export function previousClose(now: Date, cal: Calendar): Date {
  const today = nyDate(now);
  const sorted = [...cal].sort();
  for (let i = sorted.length - 1; i >= 0; i--) {
    const close = nyInstant(sorted[i], "16:00");
    if (sorted[i] <= today && close.getTime() <= now.getTime()) return close;
  }
  throw new Error("Calendar has no close before now");
}

/** D7: Day 1 is the trading day the position opens; returns the date of Day N. */
export function dayN(openDate: string, n: number, cal: Calendar): string {
  const sorted = [...cal].sort();
  const i = sorted.indexOf(openDate);
  if (i < 0) throw new Error(`${openDate} is not a trading day`);
  const j = i + n - 1;
  if (j >= sorted.length) throw new Error("Calendar too short");
  return sorted[j];
}

export function isRegularHours(now: Date, cal: Calendar): boolean {
  const p = nyParts(now);
  return cal.includes(p.date) && p.minutesOfDay >= 570 && p.minutesOfDay < 960;
}

export function minutesSinceOpen(now: Date): number {
  return nyParts(now).minutesOfDay - 570;
}
