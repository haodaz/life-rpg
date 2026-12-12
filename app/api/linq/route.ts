// Linq webhook: verify, answer 200 at once, then play the turn and text back.
import { after } from "next/server";
import { readInbound, startTyping, verifyWebhook } from "@/lib/linq";
import { deliver } from "@/lib/deliver";
import { hashHandle } from "@/lib/privacy";
import { getStore } from "@/lib/store";
import { takeTurn } from "@/lib/game";
import { trackShipmasUser } from "@/lib/shipmas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.LINQ_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "webhook secret not configured" }, { status: 500 });
  const v = verifyWebhook(secret, raw, req.headers);
  if (!v.ok) return Response.json({ error: v.reason }, { status: 401 });

  let evt: unknown;
  try { evt = JSON.parse(raw); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  const msg = readInbound(evt);
  if (!msg || msg.isGroup) return Response.json({ ok: true, ignored: true });
  if (!(await getStore().claim(msg.eventId ?? req.headers.get("webhook-id") ?? ""))) {
    return Response.json({ ok: true, duplicate: true });
  }

  after(async () => {
    const t0 = Date.now();
    const playerKey = hashHandle(msg.handle);
    void startTyping(msg.chatId);
    try {
      const turn = await takeTurn({ playerKey, text: msg.text, mirror: "turns", chatId: msg.chatId });
      for (const r of turn.replies) await deliver(msg.chatId, r);
      await trackShipmasUser(msg.handle); // real inbound only; counted once per sender
      console.log(`turn ${turn.intent}${turn.model ? " (model)" : ""} engine=${turn.ms}ms total=${Date.now() - t0}ms`);
    } catch (e) {
      console.error("turn failed", e);
    }
  });

  return Response.json({ ok: true });
}

export async function GET() {
  return Response.json({ ok: true, hint: "Linq posts message.received here" });
}
