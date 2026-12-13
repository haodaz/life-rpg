// Preview a battle card: /api/card?kind=victory (sample data). The line renders the same card per reply.
import { renderCard } from "@/lib/card";
import { allow, callerOf } from "@/lib/ratelimit";
import type { Card } from "@/lib/engine";

export const runtime = "nodejs";

const SAMPLES: Record<string, Card> = {
  menu: {
    kind: "menu", banner: "THE SLEEPING DRAGON", monsters: [],
    lines: ["QUEST BOARD (3)", "CHARACTER", "MERCHANT", "PACK (1)", "TRAPS (1)", "GUIDE", "LANGUAGE"],
    hero: { level: 2, title: "Wanderer", into: 20, need: 70, streak: 1, slain: 2, gold: 35, name: "Aria", gear: ["head", "trinket"], look: "hero_f", style: { race: "beast", body: 0, hair: 0, tunic: 1, cloak: 0, fur: 1, scale: 0 } },
  },
  hero: {
    kind: "hero", banner: "HERO", monsters: [], lines: [],
    hero: { level: 3, title: "Squire", into: 40, need: 90, streak: 3, slain: 9, gold: 55, name: "Aria", stats: { str: 11, dex: 13, con: 12, int: 9, wis: 12, cha: 10 }, gear: ["head", "body", "weapon", "trinket"], look: "hero_f", style: { race: "elf", body: 0, hair: 2, tunic: 2, cloak: 1, fur: 0, scale: 0 } },
  },
  encounter: {
    kind: "encounter", banner: "THREE MONSTERS APPEAR", lines: [],
    monsters: [
      { emoji: "", kind: "golem", name: "Laundry Golem", level: 2, max: 5 },
      { emoji: "", kind: "hydra", name: "Tax Hydra", level: 5, max: 5, heads: 3, cut: 0 },
      { emoji: "", kind: "spirit", name: "Spirit of Missing", level: 1, max: 5 },
    ],
    hero: { level: 1, title: "Wanderer", into: 0, need: 50, streak: 0, slain: 0, style: { race: "dragon", body: 0, hair: 0, tunic: 0, cloak: 2, fur: 0, scale: 0 } },
  },
  victory: {
    kind: "victory", banner: "VICTORY", lines: [],
    monsters: [
      { emoji: "", kind: "golem", name: "Laundry Golem", level: 2, max: 5, dead: true },
      { emoji: "", kind: "hydra", name: "Tax Hydra", level: 4, max: 5, heads: 3, cut: 1 },
    ],
    hero: { level: 2, title: "Wanderer", into: 15, need: 70, streak: 3, slain: 4 },
  },
  reminder: {
    kind: "reminder", banner: "TRAP SPRUNG", lines: [],
    monsters: [{ emoji: "", kind: "golem", name: "Laundry Golem", level: 3, max: 5 }],
    hero: { level: 3, title: "Squire", into: 40, need: 90, streak: 5, slain: 12 },
  },
};

export async function GET(req: Request) {
  const kind = new URL(req.url).searchParams.get("kind") ?? "encounter";
  const png = await renderCard(SAMPLES[kind] ?? SAMPLES.encounter);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=300" } });
}

// Render a card sent as JSON (the web try-it box uses this to show the same card the phone gets).
export async function POST(req: Request) {
  if (!allow("card:" + callerOf(req), 40)) return Response.json({ error: "too many" }, { status: 429 });
  let card: Card;
  try { card = await req.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  if (!card || !Array.isArray(card.monsters) || !card.hero || (card.lines && !Array.isArray(card.lines))) return Response.json({ error: "not a card" }, { status: 400 });
  card.monsters = card.monsters.slice(0, 4);
  const png = await renderCard(card);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
}
