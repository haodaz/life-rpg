// The peoples of the realm and a hero's look, shared by the web mirror, the iMessage line and the cards.
// A look travels as a few plain words ("look elf wheat plum midnight") so the web can hand it to the phone.
import { SWATCHES, type Part } from "./heroPalette";

export type RaceId = "human" | "elf" | "beast" | "dragon";
export type HeroStyle = { race: RaceId; body: number; hair: number; tunic: number; cloak: number; fur: number; scale: number };

export type Race = { id: RaceId; name: string; zh: string; word: string; bodies: string[]; builds?: string[]; kin?: string[]; parts: Part[]; calling: string; line: string };
export const RACES: Race[] = [
  { id: "human", name: "Human", zh: "人类", word: "human", bodies: ["human-1", "human-2"], builds: ["headband", "ribbon"], parts: ["hair", "tunic", "cloak"], calling: "",
    line: "Hearthmoor's own. No wings, no magic, only the stubborn habit of finishing things, and that is how every legend here began." },
  { id: "elf", name: "Elf", zh: "精灵", word: "elf", bodies: ["elf-1"], parts: ["hair", "tunic", "cloak"], calling: "WIS",
    line: "From the Whispering Woods. Elves never rush, and somehow everything still gets done: patient hands for the long, quiet quests." },
  { id: "beast", name: "Beastfolk", zh: "兽人族", word: "beastfolk", bodies: ["beast-fox", "beast-cat", "beast-wolf", "beast-rabbit"], kin: ["Fox", "Cat", "Wolf", "Rabbit"], parts: ["fur", "tunic", "cloak"], calling: "DEX",
    line: "The furred folk from the edge of the Whispering Woods. Sharp ears, quick paws: a chore is gone before anyone saw it start." },
  { id: "dragon", name: "Dragonborn", zh: "龙裔", word: "dragonborn", bodies: ["dragon-1"], parts: ["scale", "tunic", "cloak"], calling: "CON",
    line: "Hatched near Dragon's Peak, cousins of Ember by the hearth. They keep a promise the way dragons keep gold." },
];

export const DEFAULT_STYLE: HeroStyle = { race: "human", body: 0, hair: 0, tunic: 0, cloak: 0, fur: 0, scale: 0 };
export const raceOf = (s: HeroStyle) => RACES.find((r) => r.id === s.race) ?? RACES[0];
export const bodyOf = (s: HeroStyle) => { const r = raceOf(s); return r.bodies[Math.min(Math.max(0, s.body), r.bodies.length - 1)]; };
/** The two sheet sprites the older parts of the world still use. */
export const sheetOf = (s: HeroStyle): "hero_m" | "hero_f" => (s.race === "elf" || (s.race === "human" && s.body === 1) ? "hero_f" : "hero_m");

/** "elf wheat plum midnight", "beastfolk rabbit snow river crimson": what the web asks you to text. */
export function lookWords(s: HeroStyle): string {
  const r = raceOf(s);
  const build = r.kin?.[s.body] ?? r.builds?.[s.body];
  const colours = r.parts.map((p) => SWATCHES[p][s[p]]?.name ?? SWATCHES[p][0].name);
  return [r.word, build, ...colours].filter(Boolean).join(" ").toLowerCase();
}

/** Read a look from words; colours fill the race's parts in order, so "ash" or "crimson" can't be misread. */
export function parseLook(text: string): HeroStyle | null {
  const words = text.toLowerCase().replace(/[^a-z\s-]/g, " ").split(/\s+/).filter(Boolean);
  const race = RACES.find((r) => words.some((w) => w === r.word || w === r.id || (r.id === "beast" && w === "beast") || (r.id === "dragon" && w === "dragon")));
  if (!race) return null;
  const s: HeroStyle = { ...DEFAULT_STYLE, race: race.id, hair: race.id === "human" ? 0 : 0 };
  const rest = words.filter((w) => w !== race.word && w !== race.id && w !== "beast" && w !== "dragon" && w !== "look");
  const builds = (race.kin ?? race.builds ?? []).map((b) => b.toLowerCase());
  const bi = rest.findIndex((w) => builds.includes(w));
  if (bi >= 0) { s.body = builds.indexOf(rest[bi]); rest.splice(bi, 1); }
  if (race.id === "human" && s.body === 1) s.hair = 3; // the ribbon build is drawn with ember hair
  let k = 0;
  for (const part of race.parts) {
    while (k < rest.length) {
      const i = SWATCHES[part].findIndex((x) => x.name.toLowerCase() === rest[k]);
      k++;
      if (i >= 0) { s[part] = i; break; }
    }
  }
  return s;
}
