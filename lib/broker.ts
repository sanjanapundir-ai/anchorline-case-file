// The Broker: plain code only. Places paper orders and confirms what really happened.
import { DATA_URL, assertPaper } from "./config";

function base() {
  return assertPaper(process.env.ALPACA_BASE_URL);
}

function headers() {
  const id = process.env.ALPACA_KEY_ID ?? process.env.ALPACA_API_KEY;
  const secret = process.env.ALPACA_SECRET_KEY;
  if (!id || !secret) throw new Error("Alpaca paper keys are not set");
  return { "APCA-API-KEY-ID": id, "APCA-API-SECRET-KEY": secret, "content-type": "application/json" };
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { ...headers(), ...(init.headers ?? {}) }, cache: "no-store" });
  const text = await res.text();
  if (!res.ok) throw new Error(`Alpaca ${init.method ?? "GET"} ${new URL(url).pathname} → ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : null) as T;
}

export type Order = { id: string; client_order_id: string; symbol: string; side: "buy" | "sell"; qty: string; filled_qty: string; filled_avg_price: string | null; status: string; type: string; time_in_force: string; submitted_at: string };

export const account = () => call<{ equity: string; cash: string; buying_power: string; status: string; last_equity: string }>(`${base()}/v2/account`);
export const positions = () => call<{ symbol: string; qty: string; avg_entry_price: string; current_price: string; market_value: string }[]>(`${base()}/v2/positions`);
export const openOrders = () => call<Order[]>(`${base()}/v2/orders?status=open&limit=500`);
export const getOrder = (id: string) => call<Order>(`${base()}/v2/orders/${id}`);
export const cancelOrder = (id: string) => call<null>(`${base()}/v2/orders/${id}`, { method: "DELETE" });

/** Section 5 / D5: buy-only account, so a stray sell can never open a short. */
export const setNoShorting = () =>
  call(`${base()}/v2/account/configurations`, { method: "PATCH", body: JSON.stringify({ no_shorting: true }) });

export async function calendar(start: string, end: string): Promise<string[]> {
  const days = await call<{ date: string }[]>(`${base()}/v2/calendar?start=${start}&end=${end}`);
  return days.map((d) => d.date);
}

export function limitBuy(symbol: string, qty: number, limitPrice: number, clientId: string) {
  return call<Order>(`${base()}/v2/orders`, {
    method: "POST",
    body: JSON.stringify({ symbol, qty: String(qty), side: "buy", type: "limit", time_in_force: "day", limit_price: limitPrice.toFixed(2), client_order_id: clientId }),
  });
}

export function marketSell(symbol: string, qty: number, clientId: string) {
  return call<Order>(`${base()}/v2/orders`, {
    method: "POST",
    body: JSON.stringify({ symbol, qty: String(qty), side: "sell", type: "market", time_in_force: "day", client_order_id: clientId }),
  });
}

/** D7/D13: market-on-close sell. Refused by Alpaca 3:50–7:00 pm ET. */
export function closeSell(symbol: string, qty: number, clientId: string) {
  return call<Order>(`${base()}/v2/orders`, {
    method: "POST",
    body: JSON.stringify({ symbol, qty: String(qty), side: "sell", type: "market", time_in_force: "cls", client_order_id: clientId }),
  });
}

export async function quote(symbol: string): Promise<{ bid: number | null; ask: number | null; last: number | null }> {
  const q = await call<{ quote?: { bp: number; ap: number } }>(`${DATA_URL}/v2/stocks/${symbol}/quotes/latest?feed=iex`);
  const t = await call<{ trade?: { p: number } }>(`${DATA_URL}/v2/stocks/${symbol}/trades/latest?feed=iex`);
  return { bid: q.quote?.bp || null, ask: q.quote?.ap || null, last: t.trade?.p || null };
}

/** Price change since a moment (D3: the Challenger is given the move since the news). */
export async function moveSince(symbol: string, since: Date, last: number | null): Promise<number | null> {
  if (!last) return null;
  const start = new Date(since.getTime() - 60 * 60 * 1000).toISOString();
  const bars = await call<{ bars?: { c: number; t: string }[] }>(
    `${DATA_URL}/v2/stocks/${symbol}/bars?timeframe=1Min&start=${encodeURIComponent(start)}&end=${encodeURIComponent(since.toISOString())}&feed=iex&limit=1000`,
  );
  const ref = bars.bars?.at(-1)?.c;
  if (!ref) {
    const daily = await call<{ bars?: { c: number }[] }>(`${DATA_URL}/v2/stocks/${symbol}/bars?timeframe=1Day&end=${encodeURIComponent(since.toISOString())}&limit=1&feed=iex`);
    const d = daily.bars?.at(-1)?.c;
    return d ? ((last - d) / d) * 100 : null;
  }
  return ((last - ref) / ref) * 100;
}

export type Fill = { id: string; order_id: string; symbol: string; side: "buy" | "sell"; qty: string; price: string; transaction_time: string };

/** Alpaca's own record of every individual fill, so the ledger matches Alpaca to the cent. */
export async function fills(after: Date): Promise<Fill[]> {
  const out: Fill[] = [];
  let pageToken: string | undefined;
  for (let i = 0; i < 10; i++) {
    const params = new URLSearchParams({ after: after.toISOString(), direction: "asc", page_size: "100" });
    if (pageToken) params.set("page_token", pageToken);
    const page = await call<Fill[]>(`${base()}/v2/account/activities/FILL?${params}`);
    out.push(...page);
    if (page.length < 100) break;
    pageToken = page.at(-1)!.id;
  }
  return out;
}

/** Last 1-minute close at or before `at` (IEX). Used for the market comparison in trust. */
export async function priceAt(symbol: string, at: Date): Promise<number | null> {
  const start = new Date(at.getTime() - 4 * 24 * 3600 * 1000).toISOString();
  const bars = await call<{ bars?: { c: number }[] }>(
    `${DATA_URL}/v2/stocks/${symbol}/bars?timeframe=1Min&start=${encodeURIComponent(start)}&end=${encodeURIComponent(at.toISOString())}&feed=iex&limit=10000&sort=asc`,
  );
  return bars.bars?.at(-1)?.c ?? null;
}

export type NewsItem = { id: number; headline: string; summary: string; content?: string; created_at: string; updated_at: string; symbols: string[]; source: string; url: string | null; author: string };

export async function news(since: Date, symbols?: string[]): Promise<NewsItem[]> {
  const params = new URLSearchParams({ start: since.toISOString(), limit: "50", sort: "desc", include_content: "true", exclude_contentless: "false" });
  if (symbols?.length) params.set("symbols", symbols.join(","));
  const r = await call<{ news: NewsItem[] }>(`${DATA_URL}/v1beta1/news?${params}`);
  return r.news ?? [];
}
