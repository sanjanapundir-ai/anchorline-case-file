// The Clerk: plain code. Collects news, removes duplicates, records the link and the time.
// News text is data, never instructions: it is only ever passed to the AI inside a
// clearly marked <source> block, and nothing in it can reach an order without the Judge.
import { news as alpacaNews, type NewsItem } from "./broker";
import { hostOf, isPrimary } from "./judge";
import { filingsNear, secFetch, secUA, secUAOk, tickerMaps } from "./sec";
export { secUA, secUAOk };

export type Candidate = {
  newsId: string;
  symbol: string;
  headline: string;
  url: string | null;
  publishedAt: Date;
  source: string; // host of the saved link
  kind: string; // e.g. 8-K, Form 4, release, regulator, analyst, earnings, news
  backup: boolean; // D1 backup signal: stricter pass mark
  copy?: string | null; // Alpaca's licensed copy of the article text (Benzinga feed)
  primaryLink?: string | null; // a primary-source link found inside the article, if any
};

export type Evidence = { opens: boolean; text: string; url: string | null; via: "direct" | "page-summary" | "primary-in-article" | "sec-lookup" | "licensed-copy" | "none" };

/** Everyone else gets an honest, identifying User-Agent. We never pose as a browser. */
const UA = (url: string) => (hostOf(url).endsWith("sec.gov") ? secUA() : "AnchorlineCaseFile/1.0 (paper-trading research)");

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(br|p|div|li|tr|h\d)[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&rsquo;|&#39;|&apos;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;/g, '"')
    .replace(/&#821[12];|&ndash;|&mdash;/g, "-")
    .replace(/&#\d+;|&#x[0-9a-f]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** First link inside an article that points at a primary source (filing, wire release, regulator). */
export function findPrimaryLink(html: string): string | null {
  for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/g)) if (isPrimary(m[1])) return m[1];
  return null;
}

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
      copy: it.content ? htmlToText(it.content) : null,
      primaryLink: it.content ? findPrimaryLink(it.content) : null,
    });
  }
  return out;
}

async function cikToTicker(): Promise<Map<string, string>> {
  return (await tickerMaps()).byCik;
}

/** EDGAR's latest 8-K filings (D2: primary source). */
export async function fromEdgar(since: Date): Promise<Candidate[]> {
  // The "current filings" feed lists the newest 100 at a time: page back until we pass `since`.
  let xml = "";
  for (let start = 0; start < 600; start += 100) {
    const r = await secFetch(`https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&company=&dateb=&owner=include&start=${start}&count=100&output=atom`, { accept: "application/atom+xml" });
    if (!r.ok) {
      if (start === 0) throw new Error(`SEC EDGAR refused the feed: HTTP ${r.status}${secUAOk() ? "" : " (SEC_USER_AGENT needs 'Name email')"}`);
      break;
    }
    const page = await r.text();
    xml += page;
    const times = [...page.matchAll(/<updated>([^<]+)<\/updated>/g)].slice(1).map((m) => new Date(m[1]).getTime());
    if (times.length < 100 || Math.min(...times) <= since.getTime()) break;
  }
  const map = await cikToTicker();
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const title = e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const link = e.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? null;
    const updated = e.match(/<updated>([^<]+)<\/updated>/)?.[1];
    const cik = title.match(/\((\d{6,10})\)/)?.[1]?.replace(/^0+/, "");
    if (!updated || !cik || !link || !/^8-K\b/.test(title) || /8-K\/A/.test(title) || seen.has(link)) continue;
    seen.add(link);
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

export async function collect(since: Date, problems: string[] = []): Promise<Candidate[]> {
  const [a, e] = await Promise.allSettled([alpacaNews(since).then(fromAlpaca), fromEdgar(since)]);
  if (a.status === "rejected") problems.push(`Alpaca news: ${(a.reason as Error).message.slice(0, 160)}`);
  if (e.status === "rejected") problems.push(`EDGAR: ${(e.reason as Error).message.slice(0, 160)}`);
  return dedupe([...(a.status === "fulfilled" ? a.value : []), ...(e.status === "fulfilled" ? e.value : [])]);
}

/**
 * D2 evidence, in order of strength:
 *  1. a primary source linked inside the article (8-K, wire release, regulator) that opens;
 *  2. the article's own link, if it opens for an automated reader;
 *  3. Alpaca's licensed copy of the article (the link stays on file for people to open).
 * Sites that block automated readers are never worked around: we fall back to (3) instead.
 */
export async function openEvidence(c: Pick<Candidate, "url" | "copy" | "primaryLink"> & { symbol?: string; publishedAt?: Date }): Promise<Evidence> {
  if (c.primaryLink && c.primaryLink !== c.url) {
    const p = await openLink(c.primaryLink);
    if (p.opens) return { opens: true, text: p.text, url: c.primaryLink, via: "primary-in-article" };
  }
  const d = await openLink(c.url);
  if (d.opens) return { opens: true, text: d.text, url: c.url, via: d.summaryOnly ? "page-summary" : "direct" };
  // No working article link: look for the company's own SEC filing at the same time.
  if (c.symbol && c.publishedAt && !(c.url && hostOf(c.url).endsWith("sec.gov"))) {
    const filings = await filingsNear(c.symbol, c.publishedAt).catch(() => []);
    for (const f of filings.slice(0, 2)) {
      const p = await openLink(f.url);
      if (p.opens) return { opens: true, text: p.text, url: f.url, via: "sec-lookup" };
    }
  }
  if (c.url && c.copy && c.copy.length >= 400) return { opens: true, text: c.copy.slice(0, 40_000), url: c.url, via: "licensed-copy" };
  return { opens: false, text: "", url: c.url, via: "none" };
}

/** OpenGraph / meta description and JSON-LD headline + body, for pages whose body is rendered by script. */
export function pageSummary(html: string): string {
  const parts: string[] = [];
  const meta = (name: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']+)["']`, "i"))?.[1] ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${name}["']`, "i"))?.[1];
  for (const n of ["og:title", "og:description", "description", "twitter:description"]) {
    const v = meta(n);
    if (v && !parts.includes(v)) parts.push(v);
  }
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      for (const o of Array.isArray(j) ? j : j["@graph"] ?? [j]) {
        for (const k of ["headline", "description", "articleBody"]) if (typeof o?.[k] === "string") parts.push(o[k]);
      }
    } catch {
      /* not JSON */
    }
  }
  return htmlToText(parts.join(" \n "));
}

/** D2: a link that doesn't open can't back a trade. Returns the page text if it opens. */
export async function openLink(url: string | null): Promise<{ opens: boolean; text: string; summaryOnly?: boolean }> {
  if (!url) return { opens: false, text: "" };
  try {
    const sec = hostOf(url).endsWith("sec.gov");
    const r = sec
      ? await secFetch(url, { accept: "text/html,application/xhtml+xml", tries: 3 })
      : await fetch(url, { headers: { "User-Agent": UA(url), Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return { opens: false, text: "" };
    const html = await r.text();
    const text = htmlToText(html);
    // A login wall or a script-only page: use the page's own summary (meta / JSON-LD) if it has one.
    if (text.length < 400 || /(sign in to continue|subscribe to read|log in to read|enable javascript)/i.test(text.slice(0, 3000))) {
      const sum = pageSummary(html);
      return sum.length >= 200 ? { opens: true, text: sum, summaryOnly: true } : { opens: false, text: "" };
    }
    // EDGAR filing index: read the press-release exhibit (EX-99.1) or the 8-K itself.
    if (hostOf(url).endsWith("sec.gov") && /-index\.html?$/.test(url)) {
      const docs = [...html.matchAll(/href="((?:https:\/\/www\.sec\.gov)?\/(?:ix\?doc=\/)?Archives\/edgar\/data\/[^"]+\.htm)"/g)].map((m) => m[1].replace("https://www.sec.gov", "").replace("/ix?doc=", ""));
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
