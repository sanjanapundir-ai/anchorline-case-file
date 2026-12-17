// Email in and out, through Resend (D14). Inbound emails are data, never instructions (D11).
import { createHmac, timingSafeEqual } from "node:crypto";

const RESEND = "https://api.resend.com";
const DAILY_SEND_LIMIT = 100; // Resend free plan (D14)

function key() {
  const k = process.env.RESEND_API_KEY;
  if (!k) throw new Error("RESEND_API_KEY is not set");
  return k;
}

export async function send(args: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }) {
  const from = process.env.SYSTEM_EMAIL;
  if (!from) throw new Error("SYSTEM_EMAIL is not set");
  // Tracking copy: every outgoing email is also BCC'd to a second address (D16).
  const bcc = (process.env.TRACKING_BCC_EMAIL || "").trim();
  const r = await fetch(`${RESEND}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `Anchorline Case File <${from}>`, to: args.to, ...(bcc && bcc.toLowerCase() !== args.to.toLowerCase() ? { bcc: [bcc] } : {}), subject: args.subject, html: args.html, text: args.text, headers: args.headers }),
  });
  if (!r.ok) throw new Error(`Resend send failed: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return (await r.json()) as { id: string };
}

export type Received = {
  id: string;
  from: string;
  to: string[];
  subject: string;
  text: string | null;
  html: string | null;
  headers: Record<string, string>;
  message_id: string;
  authentication: { spf: string; dkim: string; dmarc: string } | null;
};

export async function getReceived(id: string): Promise<Received> {
  const r = await fetch(`${RESEND}/emails/receiving/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${key()}` } });
  if (!r.ok) throw new Error(`Resend retrieve failed: ${r.status}`);
  return (await r.json()) as Received;
}

/** Svix-style webhook signature: HMAC-SHA256 over `${id}.${timestamp}.${body}`, secret "whsec_<base64>". */
export function verifyWebhook(body: string, h: { id: string | null; timestamp: string | null; signature: string | null }, secret = process.env.RESEND_WEBHOOK_SECRET): boolean {
  if (!secret || !h.id || !h.timestamp || !h.signature) return false;
  const ts = Number(h.timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const keyBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", keyBytes).update(`${h.id}.${h.timestamp}.${body}`).digest();
  return h.signature.split(" ").some((part) => {
    const [ver, sig] = part.split(",");
    if (ver !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

export function bareAddress(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

/**
 * D11-D (owner, 16 Dec): genuine = exact sender AND (DMARC "pass", OR DMARC "gray" with SPF or DKIM "pass").
 * Resend reports "gray" when the sending domain's DMARC policy is p=none. "fail" is always refused.
 */
export function isGenuine(e: Pick<Received, "from" | "authentication">, expected = process.env.RULES_FROM ?? "squad_1@pg27.mesaschool.co") {
  const a = e.authentication;
  const checks = {
    sender: bareAddress(e.from) === expected.toLowerCase() ? "pass" : "fail",
    spf: a?.spf ?? "missing",
    dkim: a?.dkim ?? "missing",
    dmarc: a?.dmarc ?? "missing",
  };
  const authOk = checks.dmarc === "pass" || (checks.dmarc === "gray" && (checks.spf === "pass" || checks.dkim === "pass"));
  const noFail = checks.spf !== "fail" && checks.dkim !== "fail";
  return { genuine: checks.sender === "pass" && authOk && noFail, checks };
}

/** D11-E: never reply to automatic messages. */
export function isAutomatic(e: Pick<Received, "from" | "subject" | "headers">): boolean {
  const h = Object.fromEntries(Object.entries(e.headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v).toLowerCase()]));
  if (h["auto-submitted"] && h["auto-submitted"] !== "no") return true;
  if (h["precedence"] && /bulk|junk|list|auto_reply/.test(h["precedence"])) return true;
  if (h["x-autoreply"] || h["x-autorespond"] || h["list-id"]) return true;
  if (/mailer-daemon|postmaster|no-?reply/.test(bareAddress(e.from))) return true;
  return /^(auto(matic)? reply|out of (the )?office|delivery status notification|undeliverable|automatic reply)/i.test(e.subject ?? "");
}

export function underDailyLimit(sentToday: number, priority: "report" | "reply") {
  // Reports keep 15 sends in hand: replies stop at 85 of 100 (D14).
  return priority === "report" ? sentToday < DAILY_SEND_LIMIT : sentToday < DAILY_SEND_LIMIT - 15;
}
