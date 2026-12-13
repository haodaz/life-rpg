// The hero behind a private profile link, as the web world needs it for their room: name, look, trophies, gear.
import { heroByToken } from "@/lib/game";
import { title, worn, xpIntoLevel } from "@/lib/engine";
import type { PublicHero } from "@/lib/world";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await heroByToken(token);
  if (!p) return Response.json({ error: "not found" }, { status: 404 });
  const { level } = xpIntoLevel(p.xp);
  const hero: PublicHero = {
    name: p.name || "Nameless Hero", look: p.look ?? "hero_m", level, title: title(level), slain: p.slain, streak: p.streak,
    trophies: (p.trophies ?? {}) as Record<string, number>, gear: worn(p).map((g) => g.id), token,
  };
  return Response.json(hero, { headers: { "Cache-Control": "no-store" } });
}
