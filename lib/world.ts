// The web world: regions that open as the hero grows, art for monsters and heroes, and the lore.
// The site only shows this world; the only way to change it is to finish real things and text the line.
import { xpIntoLevel, type Monster, type Player } from "./engine";

export type Region = { level: number; name: string; zh: string; art: string; line: string };
export const REGIONS: Region[] = [
  { level: 1, name: "Hearthmoor", zh: "炉心村", art: "region-1", line: "A small village around the Sleeping Dragon tavern. Every hero starts here." },
  { level: 3, name: "The Whispering Woods", zh: "低语森林", art: "region-2", line: "Lanterns wake in the trees when enough Hearthlight flows back." },
  { level: 5, name: "The Iron Hills", zh: "铁丘", art: "region-3", line: "Old mines and watchtowers, for heroes who keep their streaks." },
  { level: 8, name: "The Sunken Library", zh: "沉没图书馆", art: "region-4", line: "Every step you cut becomes a page that floats back to its shelf." },
  { level: 12, name: "Dragon's Peak", zh: "巨龙之巅", art: "region-5", line: "Where the Sleeping Dragon was born. Few heroes reach it." },
];

const TITLES = ["Wanderer", "Squire", "Knight", "Champion", "Legend"];
/** Hero portrait grows with the title: 1 Wanderer … 5 Legend. */
export function heroArt(level: number): string {
  const t = level >= 12 ? 5 : level >= 8 ? 4 : level >= 5 ? 3 : level >= 3 ? 2 : 1;
  return `hero-${t}`;
}
export const heroTier = (level: number) => TITLES[Number(heroArt(level).slice(-1)) - 1];

const MONSTER_ART: Record<string, string> = {
  "Tax Hydra": "monster-hydra", "Spirit of Missing": "monster-spirit", "Laundry Golem": "monster-golem",
  "Paperwork Hydra": "monster-paperwork", "Deadline Dragon": "monster-dragon", "Box Mimic": "monster-mimic",
  "Bill Basilisk": "monster-basilisk", "Bug Swarm": "monster-swarm", "Tome Lich": "monster-lich",
  "Couch Troll": "monster-troll", "Rust Wyrm": "monster-wyrm", "Inbox Wraith": "monster-wraith",
  "Dish Kraken": "monster-kraken", "Dust Elemental": "monster-elemental", "Appointment Ogre": "monster-ogre",
  "Ringing Banshee": "monster-banshee", "Grocery Goblin": "monster-goblin", "Hunger Imp": "monster-imp",
  "Trash Slime": "monster-slime", "Thirsty Mandrake": "monster-mandrake", "Night Owl": "monster-owl",
};
/** Art for a monster ("Tax Hydra II" uses the Tax Hydra art; anything unknown is a Shade). */
export function monsterArt(name: string): string {
  const base = name.replace(/\s+(II|III|IV|V|VI|\d+)$/, "");
  return MONSTER_ART[base] ?? "monster-shade";
}

export const art = (id: string) => `/art/${id}.jpg`;

/** Hearthlight: the energy real deeds send back to the realm. Same number as total XP. */
export function hearthlight(p: Player) {
  const { level } = xpIntoLevel(p.xp);
  const next = REGIONS.find((r) => r.level > level);
  return { total: p.xp, level, open: REGIONS.filter((r) => r.level <= level), next };
}

export const monsterLine = (m: Monster) => (m.steps?.length ? `${m.steps.length - (m.cut ?? 0)} of ${m.steps.length} heads left` : `Level ${m.level}`);

/** The opening scene on the home page: the Keeper explains the bargain, then the hero turns to you. */
export const PROLOGUE: { who: "keeper" | "hero"; text: string }[] = [
  { who: "keeper", text: "Ah, you're awake. Welcome to the Sleeping Dragon, traveler." },
  { who: "keeper", text: "This realm runs on Hearthlight, the energy made each time a hero finishes a real deed. Lately, it has been fading." },
  { who: "keeper", text: "Your world, the human one, is full of quests nobody sees. Laundry. A tax form. A call you keep meaning to make." },
  { who: "keeper", text: "Tell us what your world needs done. We turn each one into a monster, split the big ones into small steps, and send word when it's time to strike." },
  { who: "keeper", text: "Finish it out there, and the light flows back here. Our world survives, and you grow stronger." },
  { who: "keeper", text: "We cannot cross into your world. But I hear you carry a small glowing stone that speaks across worlds…" },
  { who: "hero", text: "It's your phone. Text the line, and your first quest begins." },
];

/** The full-figure portrait of the look the player chose (reviewer note: the hero scene must match your pick). */
export const lookPortrait = (look?: "hero_m" | "hero_f" | null) => (look === "hero_f" ? "/art/look-2.webp" : "/art/look-1.webp");

/** Art for a defeated monster kind (trophies in the hero's room). */
export const KIND_ART: Record<string, string> = {
  hydra: "monster-hydra", spirit: "monster-spirit", golem: "monster-golem", dragon: "monster-dragon", mimic: "monster-mimic",
  basilisk: "monster-basilisk", swarm: "monster-swarm", lich: "monster-lich", troll: "monster-troll", wyrm: "monster-wyrm",
  wraith: "monster-wraith", kraken: "monster-kraken", elemental: "monster-elemental", ogre: "monster-ogre", banshee: "monster-banshee",
  goblin: "monster-goblin", imp: "monster-imp", slime: "monster-slime", mandrake: "monster-mandrake", owl: "monster-owl", shade: "monster-shade",
};

/** What the web world may show about a hero (no task text, no times): their room and their look. */
export type PublicHero = { name: string; look: "hero_m" | "hero_f"; level: number; title: string; slain: number; streak: number; trophies: Record<string, number>; gear: string[]; token?: string;
  stats?: Record<"str" | "dex" | "con" | "int" | "wis" | "cha", number>; winsToday?: number; rebirth?: boolean;
  style?: import("./heroes").HeroStyle; pet?: { name: string; wins: number } };
