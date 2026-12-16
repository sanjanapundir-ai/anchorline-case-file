import { verifyWebhook } from "@/lib/email";
import { handleInbound } from "@/lib/ops";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

// Resend `email.received` webhook (D11). Signature checked on the raw body.
export async function POST(req: Request) {
  const body = await req.text();
  const ok = verifyWebhook(body, {
    id: req.headers.get("svix-id"),
    timestamp: req.headers.get("svix-timestamp"),
    signature: req.headers.get("svix-signature"),
  });
  if (!ok) return new Response("Bad signature", { status: 401 });
  const evt = JSON.parse(body) as { type: string; data?: { email_id?: string } };
  if (evt.type !== "email.received" || !evt.data?.email_id) return Response.json({ ignored: evt.type });
  try {
    return Response.json(await handleInbound(evt.data.email_id));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
