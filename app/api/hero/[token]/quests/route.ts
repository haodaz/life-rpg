// The quest log behind a private hero link: what is on the board, with the words to text for each move.
// Read-only like the rest of the web; every change still happens by text.
import { heroByToken } from "@/lib/game";
import { shortName, xpIntoLevel } from "@/lib/engine";

export const dynamic = "force-dynamic";

export type QuestLog = {
  tz: string; streak: number; winsToday: number; level: number; into: number; need: number;
  monsters: { id: number; name: string; kind: string; level: number; task: string; short: string; steps?: string[]; cut?: number; born: string }[];
  traps: { label: string; at: string; kind: string }[];
};

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await heroByToken(token);
  if (!p) return Response.json({ error: "not found" }, { status: 404 });
  const { level, into, need } = xpIntoLevel(p.xp);
  const log: QuestLog = {
    tz: p.tz, streak: p.streak, winsToday: p.winsToday, level, into, need,
    monsters: p.monsters.map((m) => ({ id: m.id, name: m.name, kind: m.kind, level: m.level, task: m.task, short: shortName(m), steps: m.steps, cut: m.cut, born: m.born })),
    traps: (p.reminders ?? []).map((r) => ({ label: r.label, at: r.at, kind: r.kind ?? "trap" })),
  };
  return Response.json(log, { headers: { "Cache-Control": "no-store" } });
}
