// A hero's reminder traps as a calendar feed: /api/calendar/<token>.ics (subscribe with webcal://).
// Same private token as the hero page; it shows only trap times and labels.
import { heroByToken, siteUrl } from "@/lib/game";
import { buildIcs } from "@/lib/ics";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await heroByToken(token.replace(/\.ics$/, ""));
  if (!p) return new Response("not found", { status: 404 });
  const traps = (p.reminders ?? []).filter((r) => (r.kind ?? "trap") === "trap").map((r) => ({
    id: r.id, label: r.label, at: r.at, monster: p.monsters.find((m) => m.id === r.monsterId)?.name,
  }));
  const body = buildIcs(traps, { calName: "Life RPG Traps", url: siteUrl(), skipPast: true });
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="life-rpg-traps.ics"', "Cache-Control": "no-store" } });
}
