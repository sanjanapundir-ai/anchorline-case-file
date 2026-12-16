// Read-only checks against every live service, before the 8:00 pm IST open.
//   npm run smoke-test        (reads .env)
// Places no orders and sends no email. One tiny Anthropic call (a fraction of a cent).
// Prints PASS/FAIL per service, never a key.
import { neon } from "@neondatabase/serverless";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const PAPER = "https://paper-api.alpaca.markets";
const DATA = "https://data.alpaca.markets";
const env = process.env;
const results = [];
const check = async (name, fn) => {
  try {
    const detail = await fn();
    results.push([name, "PASS", detail ?? ""]);
  } catch (e) {
    results.push([name, "FAIL", String(e?.message ?? e).slice(0, 200)]);
  }
};
const need = (...keys) => {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) throw new Error(`missing ${missing.join(", ")}`);
};

const alpacaKey = env.ALPACA_KEY_ID ?? env.ALPACA_API_KEY;
const ah = () => ({ "APCA-API-KEY-ID": alpacaKey, "APCA-API-SECRET-KEY": env.ALPACA_SECRET_KEY });
const aget = async (url) => {
  const r = await fetch(url, { headers: ah() });
  if (!r.ok) throw new Error(`${new URL(url).pathname} HTTP ${r.status}`);
  return r.json();
};

await check("Alpaca: paper address", async () => {
  const base = (env.ALPACA_BASE_URL ?? PAPER).replace(/\/+$/, "");
  if (base !== PAPER) throw new Error("ALPACA_BASE_URL is not the paper address");
  return base;
});
await check("Alpaca: account", async () => {
  if (!alpacaKey || !env.ALPACA_SECRET_KEY) throw new Error("missing ALPACA_KEY_ID/ALPACA_API_KEY or ALPACA_SECRET_KEY");
  const a = await aget(`${PAPER}/v2/account`);
  const pos = await aget(`${PAPER}/v2/positions`);
  const cfg = await aget(`${PAPER}/v2/account/configurations`);
  return `status ${a.status}, equity $${Number(a.equity).toFixed(2)}, cash $${Number(a.cash).toFixed(2)}, ${pos.length} positions, no_shorting=${cfg.no_shorting}`;
});
await check("Alpaca: news (with article text)", async () => {
  const n = await aget(`${DATA}/v1beta1/news?limit=5&include_content=true`);
  const withText = n.news.filter((x) => (x.content ?? "").length > 400).length;
  return `${n.news.length} items, ${withText} with licensed article text`;
});
await check("Alpaca: quote (IEX)", async () => {
  const q = await aget(`${DATA}/v2/stocks/SPY/quotes/latest?feed=iex`);
  const t = await aget(`${DATA}/v2/stocks/SPY/trades/latest?feed=iex`);
  return `SPY last ${t.trade?.p}, bid ${q.quote?.bp} / ask ${q.quote?.ap}`;
});
await check("Alpaca: calendar", async () => {
  const c = await aget(`${PAPER}/v2/calendar?start=2026-12-16&end=2026-12-18`);
  return c.map((d) => d.date).join(", ");
});

const secUA = env.SEC_USER_AGENT || "AnchorlineCapital squad_1@pg27.mesaschool.co";
await check("SEC EDGAR: ticker -> CIK", async () => {
  const r = await fetch("https://www.sec.gov/files/company_tickers.json", { headers: { "User-Agent": secUA, "Accept-Encoding": "gzip, deflate" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const trmb = Object.values(j).find((v) => v.ticker === "TRMB");
  await new Promise((s) => setTimeout(s, 250));
  const s = await fetch(`https://data.sec.gov/submissions/CIK${String(trmb.cik_str).padStart(10, "0")}.json`, { headers: { "User-Agent": secUA, "Accept-Encoding": "gzip, deflate" } });
  if (!s.ok) throw new Error(`submissions HTTP ${s.status}`);
  const sub = await s.json();
  return `TRMB = CIK ${trmb.cik_str}; latest filing ${sub.filings.recent.form[0]} on ${sub.filings.recent.filingDate[0]}`;
});
await check("SEC EDGAR: 8-K feed", async () => {
  const r = await fetch("https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&output=atom&count=10", { headers: { "User-Agent": secUA, "Accept-Encoding": "gzip, deflate" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return `${(await r.text()).match(/<entry>/g)?.length ?? 0} entries`;
});

await check("Neon: database", async () => {
  need("DATABASE_URL");
  const sql = neon(env.DATABASE_URL);
  const t = await sql`SELECT to_regclass('public.ledger') AS ledger`;
  if (!t[0].ledger) return "connected; tables are created on the first run";
  const c = await sql`SELECT count(*)::int AS n FROM ledger`;
  return `connected; ledger has ${c[0].n} entries`;
});

await check("AI: Sonnet 5.5 structured output", async () => {
  if (env.OPENROUTER_API_KEY) {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL || "anthropic/claude-sonnet-5.5",
        max_tokens: 200,
        messages: [{ role: "user", content: 'Reply with ok=true and word="ready".' }],
        response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema: { type: "object", properties: { ok: { type: "boolean" }, word: { type: "string" } }, required: ["ok", "word"], additionalProperties: false } } },
      }),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`OpenRouter ${r.status}: ${t.slice(0, 160)}`);
    const d = JSON.parse(t);
    const out = JSON.parse(d.choices[0].message.content);
    return `via OpenRouter, parsed ${JSON.stringify(out)}; ${d.usage?.prompt_tokens}+${d.usage?.completion_tokens} tokens`;
  }
  need("ANTHROPIC_API_KEY");
  const client = new Anthropic();
  const res = await client.messages.parse({
    model: "claude-sonnet-5-5",
    max_tokens: 200,
    output_config: { effort: "low", format: zodOutputFormat(z.object({ ok: z.boolean(), word: z.string() })) },
    messages: [{ role: "user", content: 'Reply with ok=true and word="ready".' }],
  });
  if (res.stop_reason === "refusal") throw new Error("refused");
  return `parsed ${JSON.stringify(res.parsed_output)}; ${res.usage.input_tokens}+${res.usage.output_tokens} tokens`;
});

await check("Resend: API key", async () => {
  need("RESEND_API_KEY");
  const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` } });
  if (r.status === 401) {
    const j = await r.json().catch(() => ({}));
    if (/restricted/i.test(j.name ?? j.message ?? "")) return "key valid (sending-only key)";
    throw new Error("key rejected");
  }
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  return `${j.data?.length ?? 0} domains (${(j.data ?? []).map((d) => `${d.name}:${d.status}`).join(", ") || "none: use the <id>.resend.app address"})`;
});
await check("Resend: addresses set", async () => {
  need("SYSTEM_EMAIL", "REPORT_TO", "RULES_FROM", "RESEND_WEBHOOK_SECRET");
  return `from ${env.SYSTEM_EMAIL}, reports to ${env.REPORT_TO}, rules from ${env.RULES_FROM}`;
});
await check("Secrets: CRON_SECRET / WATCHDOG_SECRET", async () => {
  need("CRON_SECRET", "WATCHDOG_SECRET");
  if (env.CRON_SECRET.length < 16 || env.WATCHDOG_SECRET.length < 16) throw new Error("must be at least 16 characters");
  return "set";
});
await check("Orders switch", async () => `ORDERS_ENABLED=${env.ORDERS_ENABLED ?? "off"}, CLS_MODE=${env.CLS_MODE ?? "auto"}`);

const w = Math.max(...results.map((r) => r[0].length));
for (const [name, ok, detail] of results) console.log(`${ok === "PASS" ? "PASS" : "FAIL"}  ${name.padEnd(w)}  ${detail}`);
const failed = results.filter((r) => r[1] === "FAIL").length;
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
