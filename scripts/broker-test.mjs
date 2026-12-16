// Build step 6: ONE small paper test, run by the owner after approving it.
//   node --env-file=.env scripts/broker-test.mjs SYMBOL
// It: refuses anything but the paper address, turns on buy-only (no_shorting),
// places and cancels one limit buy far below the market, then buys 1 share and
// queues a market-on-close (cls) sell for today's close. Check the result after 2:30 am IST.
const PAPER = "https://paper-api.alpaca.markets";
const base = (process.env.ALPACA_BASE_URL ?? PAPER).replace(/\/+$/, "");
if (base !== PAPER) { console.error("Refusing: not the Alpaca paper address."); process.exit(1); }
const symbol = (process.argv[2] ?? "").toUpperCase();
if (!/^[A-Z.]{1,6}$/.test(symbol)) { console.error("Usage: node --env-file=.env scripts/broker-test.mjs SYMBOL"); process.exit(1); }
const h = { "APCA-API-KEY-ID": process.env.ALPACA_KEY_ID ?? process.env.ALPACA_API_KEY, "APCA-API-SECRET-KEY": process.env.ALPACA_SECRET_KEY, "content-type": "application/json" };
async function call(path, init = {}, root = base) {
  const r = await fetch(root + path, { ...init, headers: h });
  const t = await r.text();
  if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path} → ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}
const acct = await call("/v2/account");
console.log("Account status:", acct.status, "| equity", acct.equity);
await call("/v2/account/configurations", { method: "PATCH", body: JSON.stringify({ no_shorting: true }) });
console.log("no_shorting set:", (await call("/v2/account/configurations")).no_shorting);
const last = (await call(`/v2/stocks/${symbol}/trades/latest?feed=iex`, {}, "https://data.alpaca.markets")).trade?.p;
if (!last) throw new Error("No IEX price");
const far = (Math.floor(last * 0.8 * 100) / 100).toFixed(2);
const o1 = await call("/v2/orders", { method: "POST", body: JSON.stringify({ symbol, qty: "1", side: "buy", type: "limit", time_in_force: "day", limit_price: far }) });
console.log("Placed far limit buy", o1.id, "at", far);
await new Promise((r) => setTimeout(r, 3000));
await call(`/v2/orders/${o1.id}`, { method: "DELETE" });
console.log("Cancelled:", (await call(`/v2/orders/${o1.id}`)).status);
const o2 = await call("/v2/orders", { method: "POST", body: JSON.stringify({ symbol, qty: "1", side: "buy", type: "market", time_in_force: "day" }) });
await new Promise((r) => setTimeout(r, 5000));
console.log("1-share buy:", (await call(`/v2/orders/${o2.id}`)).status);
try {
  const o3 = await call("/v2/orders", { method: "POST", body: JSON.stringify({ symbol, qty: "1", side: "sell", type: "market", time_in_force: "cls" }) });
  console.log("cls sell ACCEPTED:", o3.id, o3.status, "→ check after the close (2:30 am IST) that it filled. CLS_MODE=auto keeps using cls.");
} catch (e) {
  console.log("cls sell REFUSED:", e.message, "\n→ CLS_MODE=auto will use 3:30 pm ET market sells for Day 3 exits (D13). Selling the test share now.");
  await call("/v2/orders", { method: "POST", body: JSON.stringify({ symbol, qty: "1", side: "sell", type: "market", time_in_force: "day" }) });
}
