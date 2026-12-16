import { bearerOk } from "@/lib/auth";
import { runOnce } from "@/lib/runner";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Called by Vercel Schedules (GET) and by the GitHub Actions scheduler (POST), both with
// Authorization: Bearer $CRON_SECRET. The run lock and the execution id stop double runs.
export async function POST(req: Request) {
  return GET(req);
}

export async function GET(req: Request) {
  if (!bearerOk(req, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });
  const now = new Date();
  // The scheduled slot this call belongs to (5-minute grid). Repeats of the same slot are skipped.
  const slot = new Date(Math.floor(now.getTime() / 300_000) * 300_000);
  const executionId = req.headers.get("x-vercel-schedule-execution-id") ?? `run-${slot.toISOString()}`;
  try {
    const r = await runOnce({ executionId, scheduledAt: slot, now });
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
