// SEC EDGAR access, done the way the SEC asks: a declared contact in the User-Agent, at most
// 5 requests a second (the SEC's ceiling is 10), backoff on 429/503, and cached lookups so
// serverless instances don't repeat the same requests.
import { getCache, putCache } from "./db";

export const DEFAULT_SEC_UA = "AnchorlineCapital squad_1@pg27.mesaschool.co";
export const secUA = () => process.env.SEC_USER_AGENT || DEFAULT_SEC_UA;
export const secUAOk = () => /\S+\s+\S+@\S+\.\S+/.test(secUA());

const MIN_GAP_MS = 200; // 5 requests per second
let nextSlot = 0;
async function takeToken() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + MIN_GAP_MS;
  if (wait) await new Promise((r) => setTimeout(r, wait));
}

export async function secFetch(url: string, init: { accept?: string; tries?: number } = {}): Promise<Response> {
  const tries = init.tries ?? 4;
  let last: Response | null = null;
  for (let i = 0; i < tries; i++) {
    await takeToken();
    const r = await fetch(url, {
      headers: { "User-Agent": secUA(), "Accept-Encoding": "gzip, deflate", Accept: init.accept ?? "*/*" },
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status !== 429 && r.status !== 503) return r;
    last = r;
    await new Promise((res) => setTimeout(res, 1000 * 2 ** i)); // 1s, 2s, 4s, 8s
  }
  return last!;
}

async function cachedJson<T>(key: string, url: string, maxAgeMin: number): Promise<T> {
  const hit = await getCache<T>(key, maxAgeMin).catch(() => null);
  if (hit) return hit;
  const r = await secFetch(url, { accept: "application/json" });
  if (!r.ok) throw new Error(`SEC ${new URL(url).pathname} → HTTP ${r.status}${secUAOk() ? "" : " (SEC_USER_AGENT needs 'Name email')"}`);
  const j = (await r.json()) as T;
  await putCache(key, j).catch(() => null);
  return j;
}

type TickerFile = Record<string, { cik_str: number; ticker: string }>;
let mem: { at: number; byCik: Map<string, string>; byTicker: Map<string, string> } | null = null;
export async function tickerMaps() {
  if (mem && Date.now() - mem.at < 6 * 3600_000) return mem;
  const j = await cachedJson<TickerFile>("sec:company_tickers", "https://www.sec.gov/files/company_tickers.json", 24 * 60);
  const vals = Object.values(j);
  mem = { at: Date.now(), byCik: new Map(vals.map((v) => [String(v.cik_str), v.ticker])), byTicker: new Map(vals.map((v) => [v.ticker.toUpperCase(), String(v.cik_str)])) };
  return mem;
}

type Submissions = { filings: { recent: { accessionNumber: string[]; acceptanceDateTime: string[]; form: string[]; primaryDocument: string[]; items?: string[] } } };

export type Filing = { form: string; acceptedAt: Date; url: string; items: string };

/** Filings a company made around a moment (a news time), newest first. */
export async function filingsNear(symbol: string, at: Date, hours = 24): Promise<Filing[]> {
  const cik = (await tickerMaps()).byTicker.get(symbol.toUpperCase().replace(".", "-"));
  if (!cik) return [];
  const pad = cik.padStart(10, "0");
  const s = await cachedJson<Submissions>(`sec:subs:${pad}`, `https://data.sec.gov/submissions/CIK${pad}.json`, 10);
  const r = s.filings.recent;
  const out: Filing[] = [];
  for (let i = 0; i < r.accessionNumber.length && i < 60; i++) {
    const accepted = new Date(r.acceptanceDateTime[i]);
    if (Math.abs(accepted.getTime() - at.getTime()) > hours * 3600_000) continue;
    if (!/^(8-K|6-K|425|SC TO|DEFA14A)/.test(r.form[i])) continue;
    const acc = r.accessionNumber[i].replace(/-/g, "");
    // The filing index: openLink follows it to the press-release exhibit (EX-99) when there is one.
    out.push({ form: r.form[i], acceptedAt: accepted, url: `https://www.sec.gov/Archives/edgar/data/${cik}/${acc}/${r.accessionNumber[i]}-index.html`, items: r.items?.[i] ?? "" });
  }
  return out.sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime());
}
