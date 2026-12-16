import { bearerOk } from "@/lib/auth";
import { watchdog } from "@/lib/ops";
import { runOnce } from "@/lib/runner";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Called by GitHub Actions, off the hour (D12, D14). Separate infrastructure from Vercel Schedules.
export async function POST(req: Request) {
  if (!bearerOk(req, process.env.WATCHDOG_SECRET)) return new Response("Unauthorized", { status: 401 });
  const now = new Date();
  const slot = new Date(Math.floor(now.getTime() / 300_000) * 300_000);
  try {
    const r = await watchdog(() => runOnce({ executionId: `watchdog-${slot.toISOString()}`, scheduledAt: slot, now }));
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
