// The hearthling: a small fire spirit that hatches by the hero's hearth when the full version is unlocked and grows
// only with real wins, like everything else in the realm. Pure helpers; the engine decides when they speak.

export type Pet = { name: string; wins: number; born: string };
export type PetStage = "egg" | "hatchling" | "young" | "grown";

export const PET_STAGES: { stage: PetStage; from: number; en: string; zh: string }[] = [
  { stage: "egg", from: 0, en: "a warm egg", zh: "一颗温热的蛋" },
  { stage: "hatchling", from: 1, en: "a hatchling", zh: "刚出壳的小家伙" },
  { stage: "young", from: 10, en: "a young hearthling", zh: "半大的炉灵" },
  { stage: "grown", from: 30, en: "a grown hearthling", zh: "长成的炉灵" },
];

export function stageOf(p: Pet): PetStage {
  return [...PET_STAGES].reverse().find((s) => p.wins >= s.from)!.stage;
}
export const stageInfo = (p: Pet) => PET_STAGES.find((s) => s.stage === stageOf(p))!;
/** Wins still needed for the next stage, or null when grown. */
export function toNext(p: Pet): number | null {
  const next = PET_STAGES.find((s) => s.from > p.wins);
  return next ? next.from - p.wins : null;
}

const CHEERS: [string, string][] = [
  ["{n} does a happy loop around your head.", "{n}绕着你的头开心地转了一圈。"],
  ["{n} puffs a tiny smoke ring in your honour.", "{n}为你吐了一个小小的烟圈。"],
  ["{n} pounces on the fallen monster's shadow, very proud.", "{n}扑向怪物倒下的影子，得意极了。"],
  ["{n} glows a little brighter. It likes it when you win.", "{n}亮了一点。它喜欢看你赢。"],
  ["{n} curls up on your shoulder, warm as a teacup.", "{n}缩在你肩上，暖得像一杯茶。"],
];
const MORNINGS: [string, string][] = [
  ["{n} slept curled on your quest board and woke up hungry for quests.", "{n}蜷在任务板上睡了一夜，醒来就饿着要任务。"],
  ["{n} is already sitting by the door, tail flickering.", "{n}已经坐在门口等你了，尾巴一闪一闪。"],
  ["{n} warmed your boots by the fire. Ready when you are.", "{n}在炉边把你的靴子烤暖了。随时出发。"],
];

const fill = (s: string, n: string) => s.replace(/\{n\}/g, n);
export const cheer = (p: Pet, zh: boolean) => fill(CHEERS[p.wins % CHEERS.length][zh ? 1 : 0], p.name);
export const morning = (p: Pet, day: number, zh: boolean) => fill(MORNINGS[day % MORNINGS.length][zh ? 1 : 0], p.name);

/** The line for a stage reached on this win, if any. */
export function grewLine(p: Pet, zh: boolean): string | null {
  if (p.wins === 1) return zh ? `你的蛋裂开了：${p.name}眨着眼睛看着你，是一只炉灵！` : `Your egg cracks: ${p.name}, a hearthling, blinks up at you!`;
  if (p.wins === 10) return zh ? `${p.name}长大了，成了半大的炉灵，跟得上你的脚步了。` : `${p.name} has grown into a young hearthling and keeps pace beside you now.`;
  if (p.wins === 30) return zh ? `${p.name}长成了。炉火在它身上熊熊燃烧。` : `${p.name} is fully grown. The hearth burns bright in it.`;
  return null;
}
