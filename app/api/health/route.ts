import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    ok: true,
    service: "life-rpg",
    time: new Date().toISOString(),
    linq: { apiKey: Boolean(process.env.LINQ_API_KEY), webhookSecret: Boolean(process.env.LINQ_WEBHOOK_SECRET) },
    store: getStore().kind,
  });
}
