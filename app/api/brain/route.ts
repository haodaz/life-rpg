// Same game brain as the iMessage line, open to judges. Each `session` is its own sandbox hero.
import { takeTurn } from "@/lib/game";
import { modelLabel } from "@/lib/llm";
import { allow, callerOf } from "@/lib/ratelimit";
import { hashHandle } from "@/lib/privacy";
import { getStore } from "@/lib/store";
import { levelFromXp, title, type Player } from "@/lib/engine";

export const dynamic = "force-dynamic";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(req: Request) {
  if (!allow(callerOf(req), 20)) {
    return Response.json({ error: "Easy, hero: too many messages at once. Try again in a minute." }, { status: 429, headers: CORS });
  }
  let body: any;
  try { body = await req.json(); } catch { body = {}; }
  const messages: string[] = Array.isArray(body.messages) ? body.messages : [body.message ?? body.text ?? body.body].filter(Boolean);
  if (messages.length === 0 || messages.some((m) => typeof m !== "string" || m.length > 500)) {
    return Response.json({ error: 'Send {"message": "laundry, tax form, call mom", "session": "any-id"}' }, { status: 400, headers: CORS });
  }
  const session = String(body.session ?? "judge").slice(0, 64);
  const playerKey = "brain-" + hashHandle("brain:" + session).slice(0, 24);
  const turns = [];
  for (const m of messages.slice(0, 10)) {
    const t = await takeTurn({ playerKey, text: m, mirror: "brain-turns", tz: typeof body.tz === "string" ? body.tz.slice(0, 64) : undefined });
    turns.push({ in: m, replies: t.replies, intent: t.intent, ms: t.ms, model: t.model, ...(t.model ? { modelName: modelLabel().model, provider: modelLabel().provider } : {}) });
  }
  const last = await takeLastState(playerKey);
  return Response.json({ session, turns, hero: last }, { headers: CORS });
}

async function takeLastState(playerKey: string) {
  const p = await getStore().get<Player>(`player:${playerKey}`);
  if (!p) return null;
  const level = levelFromXp(p.xp);
  return { level, title: title(level), xp: p.xp, streak: p.streak, slain: p.slain, board: p.monsters.map((m) => `${m.name} Lv${m.level}`) };
}

export async function GET() {
  return Response.json(
    {
      about: "Life RPG brain. POST a message, get the replies the iMessage line would send.",
      example: { message: "laundry, tax form, call mom", session: "judge-1" },
      also: { messages: ["START", "laundry, tax form", "laundry done", "status"], session: "judge-2" },
    },
    { headers: CORS },
  );
}
