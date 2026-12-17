// A local page for pasting keys into .env. Runs only on this computer (127.0.0.1),
// needs a one-time token in the address, saves straight to .env and never prints a key.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { exec } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");
if (!fs.existsSync(envPath)) fs.copyFileSync(path.join(root, ".env.example"), envPath);

const FIELDS = [
  ["ALPACA_KEY_ID", "Alpaca paper Key ID", "Starts with PK"],
  ["ALPACA_SECRET_KEY", "Alpaca paper Secret Key", "Long, shown once when you generate it"],
  ["GEMINI_API_KEY", "Gemini API key", "Starts with AIza. Used for the AI calls"],
  ["ANTHROPIC_API_KEY", "Anthropic API key (optional)", "Starts with sk-ant-"],
  ["DATABASE_URL", "Neon database URL (pooled)", "Starts with postgres"],
  ["RESEND_API_KEY", "Resend API key", "Starts with re_"],
  ["SYSTEM_EMAIL", "System email address", "The address the app sends from"],
  ["RESEND_WEBHOOK_SECRET", "Resend webhook signing secret", "Starts with whsec_"],
  ["INBOUND_ADDRESS", "Inbound email address", "The address that receives the family emails"],
  ["OWNER_ALERT_EMAIL", "Your own email for alerts", "Not the squad address"],
];

const check = {
  ALPACA_KEY_ID: (v) => (/^(PK|AK)[A-Z0-9]{8,40}$/.test(v) ? "" : "A Key ID starts with PK and has no spaces (about 20 to 26 characters)."),
  ALPACA_SECRET_KEY: (v) => (v.startsWith("PK") || v.startsWith("http") || v.length < 30 || v.length > 70 ? "That doesn't look like a Secret Key. It is long (about 44 characters) and doesn't start with PK." : ""),
  GEMINI_API_KEY: (v) => (/^(AIza|AQ\.)[A-Za-z0-9_.-]{20,}$/.test(v) ? "" : "A Gemini key starts with AIza or AQ. and has no spaces."),
  ANTHROPIC_API_KEY: (v) => (v.startsWith("sk-ant-") ? "" : "This should start with sk-ant-."),
  DATABASE_URL: (v) => (/^postgres(ql)?:\/\//.test(v) ? "" : "This should start with postgresql://."),
  RESEND_API_KEY: (v) => (v.startsWith("re_") ? "" : "This should start with re_."),
  RESEND_WEBHOOK_SECRET: (v) => (v.startsWith("whsec_") ? "" : "This should start with whsec_."),
  SYSTEM_EMAIL: (v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "" : "This should be an email address."),
  INBOUND_ADDRESS: (v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "" : "This should be an email address."),
  OWNER_ALERT_EMAIL: (v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "" : "This should be an email address."),
};

const token = crypto.randomBytes(12).toString("hex");
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function current(name) {
  const m = fs.readFileSync(envPath, "utf8").match(new RegExp(`^[ \\t]*${name}=(.*)$`, "m"));
  return m ? m[1].replace(/[\s"']/g, "") : "";
}
function write(name, val) {
  let s = fs.readFileSync(envPath, "utf8");
  const re = new RegExp(`^[ \\t]*${name}=.*$`, "m");
  s = re.test(s) ? s.replace(re, () => `${name}=${val}`) : s.replace(/\n*$/, "\n") + `${name}=${val}\n`;
  fs.writeFileSync(envPath, s);
}

function page(results = {}) {
  const rows = FIELDS.map(([k, label, hint]) => {
    const cur = current(k);
    const r = results[k];
    const status = r ? (r.ok ? `<span class="ok">Saved (${r.len} characters)</span>` : `<span class="bad">${esc(r.msg)}</span>`)
      : cur ? `<span class="ok">Already set (${cur.length} characters)</span>` : `<span class="muted">Empty</span>`;
    return `<label><b>${esc(label)}</b> <small>${esc(hint)}</small><br>
      <input type="password" name="${k}" autocomplete="off" spellcheck="false" placeholder="Paste here, or leave blank to keep what is saved"><br>${status}</label>`;
  }).join("");
  return `<!doctype html><meta charset="utf-8"><title>Add your keys</title>
<style>body{font:16px/1.5 system-ui;max-width:640px;margin:32px auto;padding:0 16px;color:#1c2430}
label{display:block;margin:18px 0}input{width:100%;padding:10px;font-size:16px;border:1px solid #9aa5b1;border-radius:6px;margin:4px 0}
small{color:#5b6773}.ok{color:#1a7f37}.bad{color:#b42318}.muted{color:#5b6773}
button{font-size:17px;padding:12px 22px;border:0;border-radius:8px;background:#1f4fd8;color:#fff;cursor:pointer}
.note{background:#f1f4f8;padding:12px 14px;border-radius:8px}</style>
<h1>Add your keys</h1>
<p class="note">Paste each key into its box and click Save. Keys go only into the <code>.env</code> file on this computer. They are hidden as you paste and are never shown again. Leave a box blank to skip it.</p>
<form method="post" action="/save?t=${token}">${rows}<button>Save keys</button></form>
<p><a href="/done?t=${token}">I'm finished, close this page</a></p>`;
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  if (u.searchParams.get("t") !== token || !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || "")) { res.writeHead(403).end("Not allowed"); return; }
  if (u.pathname === "/done") { res.end("Closed. You can close this tab."); setTimeout(() => process.exit(0), 200); return; }
  if (req.method === "POST" && u.pathname === "/save") {
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 20000) req.destroy(); });
    req.on("end", () => {
      const form = new URLSearchParams(body);
      const results = {};
      for (const [k] of FIELDS) {
        const v = (form.get(k) || "").replace(/[\s"']/g, "");
        if (!v) continue;
        const msg = check[k](v);
        if (msg) results[k] = { ok: false, msg };
        else { write(k, v); results[k] = { ok: true, len: v.length }; }
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page(results));
    });
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page());
});

server.listen(0, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${server.address().port}/?t=${token}`;
  console.log("Form is open in your browser.");
  exec(`open "${url}"`);
});
setTimeout(() => process.exit(0), 30 * 60 * 1000);
