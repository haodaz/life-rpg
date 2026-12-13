// The Ember Trials: a short roguelike the web world offers, fought with the attributes earned out in real life.
// Five floors under the Realm Gate; each round you pick one of six moves (one per attribute), after each win
// you pick one of three boons for this run. Pure and seeded, so it is tested like the engine.
import type { Stat } from "./engine";

export type Stats = Record<Stat, number>;
export type Move = Stat;

export type Foe = { name: string; kind: string; hp: number; max: number; atk: number };
export type Boon = { id: string; name: string; text: string; apply: (r: Run) => void };

export type Run = {
  floor: number; // 1..FLOORS
  stats: Stats; // this run's attributes (real ones plus boons)
  hp: number;
  max: number;
  foe: Foe;
  guard: number; // rounds of halved damage left
  weak: number; // rounds the foe hits softer
  focus: boolean; // next attack doubles
  breaths: number; // guards left this fight that also heal
  log: string[];
  state: "fight" | "boon" | "won" | "lost";
  boons: Boon[]; // offered after a win
  taken: string[];
  seed: number;
};

export const FLOORS = 5;
export const MOVES: { stat: Move; name: string; what: string }[] = [
  { stat: "str", name: "Strike", what: "One heavy blow" },
  { stat: "dex", name: "Flurry", what: "Two quick cuts" },
  { stat: "con", name: "Guard", what: "Brace and recover" },
  { stat: "int", name: "Focus", what: "Next blow lands double" },
  { stat: "wis", name: "Read", what: "Its blows soften" },
  { stat: "cha", name: "Taunt", what: "It may lose its nerve" },
];

const FOES: { name: string; kind: string }[][] = [
  [{ name: "Trash Slime", kind: "slime" }, { name: "Dust Elemental", kind: "elemental" }, { name: "Thirsty Mandrake", kind: "mandrake" }],
  [{ name: "Laundry Golem", kind: "golem" }, { name: "Dish Kraken", kind: "kraken" }, { name: "Grocery Goblin", kind: "goblin" }],
  [{ name: "Inbox Wraith", kind: "wraith" }, { name: "Ringing Banshee", kind: "banshee" }, { name: "Couch Troll", kind: "troll" }],
  [{ name: "Tax Hydra", kind: "hydra" }, { name: "Bill Basilisk", kind: "basilisk" }, { name: "Tome Lich", kind: "lich" }],
  [{ name: "Deadline Dragon", kind: "dragon" }],
];

/** Mulberry32: small, seedable, good enough for a game. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const roll = (r: Run) => {
  const f = rng(r.seed);
  const v = f();
  r.seed = (r.seed * 1103515245 + 12345) >>> 0;
  return v;
};

function foeFor(floor: number, r: Run): Foe {
  const pool = FOES[floor - 1];
  const pick = pool[Math.floor(roll(r) * pool.length)];
  const boss = floor === FLOORS;
  const max = boss ? 50 : 13 + floor * 7;
  return { ...pick, hp: max, max, atk: boss ? 6.6 : 2.4 + floor * 1.05 };
}

export function maxHp(s: Stats) { return Math.round(26 + s.con * 1.2); }

export function start(stats: Stats, seed: number): Run {
  const s = { ...stats };
  const r: Run = { floor: 1, stats: s, hp: maxHp(s), max: maxHp(s), foe: null as unknown as Foe, guard: 0, weak: 0, focus: false, breaths: 2, log: [], state: "fight", boons: [], taken: [], seed: seed >>> 0 || 1 };
  r.foe = foeFor(1, r);
  r.log.push(`Floor 1. A ${r.foe.name} rises from the embers.`);
  return r;
}

const BOONS: ((r: Run) => Boon)[] = [
  () => ({ id: "str", name: "Ember Edge", text: "STR +3 for this run", apply: (r) => { r.stats.str += 3; } }),
  () => ({ id: "dex", name: "Quickstep", text: "DEX +3 for this run", apply: (r) => { r.stats.dex += 3; } }),
  () => ({ id: "con", name: "Hearth Mail", text: "CON +2, max HP grows", apply: (r) => { r.stats.con += 2; const m = maxHp(r.stats); r.hp += m - r.max; r.max = m; } }),
  () => ({ id: "int", name: "Lamp of Study", text: "INT +3 for this run", apply: (r) => { r.stats.int += 3; } }),
  () => ({ id: "wis", name: "Owl Feather", text: "WIS +3 for this run", apply: (r) => { r.stats.wis += 3; } }),
  () => ({ id: "cha", name: "Bright Banner", text: "CHA +3 for this run", apply: (r) => { r.stats.cha += 3; } }),
  () => ({ id: "heal", name: "Warm Bread", text: "Heal half your HP", apply: (r) => { r.hp = Math.min(r.max, r.hp + Math.ceil(r.max / 2)); } }),
];

function offerBoons(r: Run) {
  const idx = BOONS.map((_, i) => i);
  const out: Boon[] = [];
  // a hurt hero is always offered bread
  if (r.hp < r.max * 0.5) { out.push(BOONS[6](r)); idx.splice(6, 1); }
  while (out.length < 3) { const k = Math.floor(roll(r) * idx.length); out.push(BOONS[idx[k]](r)); idx.splice(k, 1); }
  r.boons = out;
}

const hit = (base: number, r: Run) => Math.max(1, Math.round(base * (0.65 + roll(r) * 0.7)));

/** One round: your move, then the foe answers if it still stands. Returns a new run. */
export function act(prev: Run, move: Move): Run {
  if (prev.state !== "fight") return prev;
  const r: Run = structuredClone({ ...prev, boons: [] }) as Run;
  const s = r.stats, f = r.foe;
  const mult = r.focus ? 2 : 1;
  let skip = false;
  const deal = (n: number, verb: string) => { f.hp = Math.max(0, f.hp - n); r.log.push(`${verb} ${n}.`); };
  if (move === "str") { deal(hit((4.5 + s.str * 0.4) * mult, r), r.focus ? "A focused Strike lands for" : "You Strike for"); r.focus = false; }
  else if (move === "dex") {
    let total = 0;
    for (let k = 0; k < 2; k++) if (roll(r) > 0.15) total += hit((2 + s.dex * 0.25) * mult, r);
    r.focus = false;
    if (total) deal(total, "Your Flurry cuts for"); else r.log.push("Your Flurry misses.");
  } else if (move === "con") {
    r.guard = 2;
    // only two guards a fight catch your breath; after that you only brace
    const heal = r.breaths > 0 ? Math.round(s.con * 0.6) : 0;
    r.breaths = Math.max(0, r.breaths - 1);
    r.hp = Math.min(r.max, r.hp + heal);
    r.log.push(heal ? `You Guard and catch your breath (+${heal} HP).` : "You Guard. No breath left to catch.");
  }
  else if (move === "int") { r.focus = true; r.log.push("You Focus. Your next blow lands double."); }
  else if (move === "wis") { r.weak = 3; deal(hit(1 + s.wis * 0.2, r), `You Read its pattern; it hits softer. You also land`); }
  else if (move === "cha") {
    const chance = Math.min(0.6, 0.12 + s.cha * 0.025);
    if (roll(r) < chance) { skip = true; r.log.push(`You Taunt. The ${f.name} falters and loses its turn.`); }
    else r.log.push(`You Taunt. The ${f.name} only snarls.`);
  }

  if (f.hp <= 0) {
    r.log.push(`The ${f.name} falls. Hearthlight flickers back.`);
    if (r.floor === FLOORS) { r.state = "won"; r.log.push("The trials are cleared. The gate glows gold for you."); }
    else { r.state = "boon"; offerBoons(r); }
    return r;
  }
  if (!skip) {
    let dmg = hit(f.atk, r);
    if (r.weak > 0) dmg = Math.max(1, Math.round(dmg * 0.6));
    if (r.guard > 0) dmg = Math.max(1, Math.round(dmg * 0.5));
    r.hp = Math.max(0, r.hp - dmg);
    r.log.push(`The ${f.name} hits you for ${dmg}.`);
  }
  if (r.guard > 0) r.guard--;
  if (r.weak > 0) r.weak--;
  if (r.hp <= 0) { r.state = "lost"; r.log.push(`You fall on floor ${r.floor}. The embers carry you home.`); }
  r.log = r.log.slice(-6);
  return r;
}

/** Take a boon and go down to the next floor. */
export function choose(prev: Run, id: string): Run {
  if (prev.state !== "boon") return prev;
  const r: Run = structuredClone({ ...prev, boons: [] }) as Run;
  const b = prev.boons.find((x) => x.id === id) ?? prev.boons[0];
  (BOONS.find((mk) => mk(r).id === b.id) ?? BOONS[6])(r).apply(r);
  r.taken.push(b.name);
  r.floor += 1;
  r.foe = foeFor(r.floor, r);
  r.guard = 0; r.weak = 0; r.focus = false; r.breaths = 2;
  r.state = "fight";
  r.log = [`${b.name}: ${b.text}.`, r.floor === FLOORS ? `Floor ${r.floor}. The Deadline Dragon wakes.` : `Floor ${r.floor}. A ${r.foe.name} rises.`];
  return r;
}

/** Runs a hero may start today: one, plus one for every real win today (a visitor practises with three). */
export function chargesFor(winsToday: number | null): number {
  return winsToday === null ? 3 : 1 + Math.min(5, Math.max(0, winsToday));
}
