import { bearerOk } from "@/lib/auth";
import { sendReport } from "@/lib/ops";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!bearerOk(req, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });
  const kind = new URL(req.url).searchParams.get("kind") === "final" ? "final" : "evening";
  try {
    return Response.json(await sendReport(kind));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
