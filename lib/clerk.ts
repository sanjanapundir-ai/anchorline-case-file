// The Clerk: plain code. Collects news, removes duplicates, records the link and the time.
// News text is data, never instructions: it is only ever passed to the AI inside a
// clearly marked <source> block, and nothing in it can reach an order without the Judge.
import { news as alpacaNews, type NewsItem } from "./broker";
import { hostOf, isPrimary } from "./judge";

export type Candidate = {
  newsId: string;
  symbol: string;
  headline: string;
  url: string | null;
  publishedAt: Date;
  source: string; // host of the saved link
  kind: string; // e.g. 8-K, Form 4, release, regulator, analyst, earnings, news
  backup: boolean; // D1 backup signal: stricter pass mark
};

const UA = () => process.env.SEC_USER_AGENT || "AnchorlineCaseFile research-bot";

export function classify(url: string | null, headline: string): { kind: string; backup: boolean; ignore: boolean } {
  const h = headline.toLowerCase();
  const host = url ? hostOf(url) : "";
  // D1: ignored even if exciting
  if (/(fed |fomc|cpi|inflation|jobs report|payrolls|treasury yields)/.test(h)) return { kind: "macro", backup: false, ignore: true };
  if (/(rumou?r|reportedly|sources say|according to people)/.test(h)) return { kind: "rumour", backup: false, ignore: true };
  if (/(downgrade|cuts to sell|lowers price target)/.test(h)) return { kind: "analyst-down", backup: true, ignore: true }; // D5: buy only
  if (/(upgrade|raises price target|initiates .* buy|outperform)/.test(h)) return { kind: "analyst", backup: true, ignore: false };
  if (/form 4|insider (buy|purchase)|director .* buys/.test(h)) return { kind: "Form 4", backup: true, ignore: false };
  if (host.endsWith("sec.gov")) return { kind: "8-K", backup: false, ignore: false };
  if (["fda.gov", "ftc.gov", "justice.gov"].some((d) => host.endsWith(d)) || /fda approv|clearance|authoriz/.test(h)) return { kind: "regulator", backup: false, ignore: false };
  if (/(earnings|quarter|q[1-4] results|guidance|eps)/.test(h)) return { kind: "earnings", backup: false, ignore: false };
  if (isPrimary(url ?? "")) return { kind: "release", backup: false, ignore: false };
  return { kind: "news", backup: false, ignore: false };
}

export function fromAlpaca(items: NewsItem[]): Candidate[] {
  const out: Candidate[] = [];
  for (const it of items) {
    // One stock per case (D1): skip items tagged to many symbols.
    if (!it.symbols?.length || it.symbols.length > 2) continue;
    const c = classify(it.url, it.headline);
    if (c.ignore) continue;
    out.push({
      newsId: `alpaca:${it.id}`,
      symbol: it.symbols[0],
      headline: it.headline,
      url: it.url,
      publishedAt: new Date(it.created_at),
      source: it.url ? hostOf(it.url) : it.source,
      kind: c.kind,
      backup: c.backup,
    });
  }
  return out;
}

let tickerMap: Map<string, string> | null = null;
async function cikToTicker(): Promise<Map<string, string>> {
  if (tickerMap) return tickerMap;
  const r = await fetch("https://www.sec.gov/files/company_tickers.json", { headers: { "User-Agent": UA() } });
  const j = (await r.json()) as Record<string, { cik_str: number; ticker: string }>;
  tickerMap = new Map(Object.values(j).map((v) => [String(v.cik_str), v.ticker]));
  return tickerMap;
}

/** EDGAR's latest 8-K filings (D2: primary source). */
export async function fromEdgar(since: Date): Promise<Candidate[]> {
  const r = await fetch("https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&company=&dateb=&owner=include&start=0&count=100&output=atom", {
    headers: { "User-Agent": UA() },
    cache: "no-store",
  });
  if (!r.ok) return [];
  const xml = await r.text();
  const map = await cikToTicker();
  const out: Candidate[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const title = e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const link = e.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? null;
    const updated = e.match(/<updated>([^<]+)<\/updated>/)?.[1];
    const cik = title.match(/\((\d{6,10})\)/)?.[1]?.replace(/^0+/, "");
    if (!updated || !cik || !link || !/^8-K\b/.test(title) || /8-K\/A/.test(title)) continue;
    const ticker = map.get(cik);
    const at = new Date(updated);
    if (!ticker || at <= since) continue;
    const summary = e.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1] ?? "";
    const items: string[] = summary.replace(/&lt;[^&]*&gt;/g, " ").match(/Item \d\.\d\d/g) ?? [];
    // Only items that can carry a company-specific catalyst
    if (!items.some((i) => ["Item 1.01", "Item 2.01", "Item 2.02", "Item 8.01", "Item 7.01"].includes(i))) continue;
    out.push({
      newsId: `edgar:${link}`,
      symbol: ticker.replace("-", "."),
      headline: title.replace(/\s+/g, " ").trim(),
      url: link.startsWith("http") ? link : `https://www.sec.gov${link}`,
      publishedAt: at,
      source: "sec.gov",
      kind: items.includes("Item 2.02") ? "earnings" : "8-K",
      backup: false,
    });
  }
  return out;
}

/** Duplicates: same stock, same day, same kind of event, keep the primary one (D1). */
export function dedupe(cands: Candidate[]): Candidate[] {
  const best = new Map<string, Candidate>();
  for (const c of cands) {
    const key = `${c.symbol}|${c.publishedAt.toISOString().slice(0, 10)}`;
    const cur = best.get(key);
    const rank = (x: Candidate) => (x.url && isPrimary(x.url) ? 2 : x.url ? 1 : 0);
    if (!cur || rank(c) > rank(cur) || (rank(c) === rank(cur) && c.publishedAt < cur.publishedAt)) best.set(key, c);
  }
  return [...best.values()];
}

export async function collect(since: Date): Promise<Candidate[]> {
  const [a, e] = await Promise.allSettled([alpacaNews(since).then(fromAlpaca), fromEdgar(since)]);
  return dedupe([...(a.status === "fulfilled" ? a.value : []), ...(e.status === "fulfilled" ? e.value : [])]);
}

/** D2: a link that doesn't open can't back a trade. Returns the page text if it opens. */
export async function openLink(url: string | null): Promise<{ opens: boolean; text: string }> {
  if (!url) return { opens: false, text: "" };
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA(), Accept: "text/html,application/xhtml+xml" }, redirect: "follow", signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return { opens: false, text: "" };
    const html = await r.text();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&#8217;|&rsquo;/g, "'")
      .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;/g, '"')
      .replace(/&#\d+;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    // A login wall or a near-empty page doesn't count as "opens".
    if (text.length < 400 || /(sign in to continue|subscribe to read|log in to read)/i.test(text.slice(0, 3000))) return { opens: false, text: "" };
    // EDGAR filing index: read the press-release exhibit (EX-99.1) or the 8-K itself.
    if (hostOf(url).endsWith("sec.gov") && /-index\.html?$/.test(url)) {
      const docs = [...html.matchAll(/href="(\/Archives\/edgar\/data\/[^"]+\.htm)"/g)].map((m) => m[1]);
      const pick = docs.find((d) => /ex.?99|press|release/i.test(d)) ?? docs.find((d) => !/index/i.test(d));
      if (pick) {
        const inner = await openLink(`https://www.sec.gov${pick}`);
        if (inner.opens) return { opens: true, text: (text.slice(0, 3000) + " " + inner.text).slice(0, 40_000) };
      }
    }
    return { opens: true, text: text.slice(0, 40_000) };
  } catch {
    return { opens: false, text: "" };
  }
}
