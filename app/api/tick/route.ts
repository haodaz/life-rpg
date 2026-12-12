// The clock: springs due traps and sends 8am reports. Call every minute (cron) with the CRON_SECRET.
import { tick } from "@/lib/game";
import { deliver } from "@/lib/deliver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const q = new URL(req.url).searchParams.get("key");
  if (!secret || (auth !== `Bearer ${secret}` && q !== secret)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const sent = await tick(deliver);
  return Response.json({ ok: true, sent });
}

export const GET = run;
export const POST = run;
