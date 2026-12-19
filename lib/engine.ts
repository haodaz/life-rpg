// The game engine: (player state, message, time) -> (new state, replies).
// Pure and synchronous so it answers in milliseconds; storage, the model and sending live elsewhere.
// Speaks English and Chinese (player.lang); battle cards stay English (pixel font).

import { growthLine, growthLineZh, hasCJK, spawnFor, stem, words, type Kind } from "./bestiary";
import { RACES, lookWords, parseLook, sheetOf, type HeroStyle } from "./heroes";
import { cheer, grewLine, morning, stageInfo, toNext, type Pet } from "./pet";
import { advance, startExpedition, status as expeditionStatus, type Expedition } from "./expedition";
import { weekKey } from "./hearthboard";
import { templateSteps } from "./steps";
import { clock, clockZh, parseWhen, wall, whenLabel, whenLabelZh } from "./when";

export type Lang = "en" | "zh";

export type Monster = {
  id: number;
  task: string;
  name: string; // English name (cards use it)
  zh?: string; // Chinese name
  emoji: string;
  kind: Kind;
  level: number; // also its HP in pips
  grown: number; // nights survived
  born: string; // day key
  steps?: string[]; // heads to cut, for big monsters
  cut?: number; // heads already cut
  shielded?: boolean; // won't grow tonight
};

export type Reminder = { id: number; monsterId: number | null; label: string; at: string; kind?: "trap" | "focus" };

export type Pending =
  | { action: "done" | "hit" | "skip"; ids: number[] }
  | { action: "remind"; monsterId: number; at: string };

export type Player = {
  id: string; // hashed handle, never the raw number
  createdAt: string;
  xp: number; // total XP
  monsters: Monster[];
  nextId: number;
  slain: number;
  day: string; // last day we saw them (YYYY-MM-DD in their time zone)
  lastWinDay: string | null;
  streak: number;
  winsToday: number;
  optedOut: boolean;
  pending: Pending | null;
  tz: string;
  tzTold?: boolean;
  chatId?: string | null;
  reminders?: Reminder[];
  lastSeen?: string; // ISO
  lastReport?: string; // day key of the last morning report
  gold?: number;
  bag?: Record<string, number>;
  menu?: "main" | "shop" | "bag" | "lang" | null;
  lang?: Lang;
  langSet?: boolean; // chose a language on purpose; don't auto-switch
  name?: string; // hero name the player picked
  feats?: Partial<Record<Stat, number>>; // real wins that raise each attribute
  gear?: Partial<Record<Slot, string>>; // equipped gear ids, one per slot
  web?: string; // secret token for the private hero page (/hero/<token>)
  trophies?: Partial<Record<Kind, number>>; // monsters defeated, by kind: they hang in the hero's room
  look?: "hero_m" | "hero_f"; // how the hero appears in the realm
  rebirthUntil?: string; // ISO: a Mirror of Rebirth lets the web mirror change race until then
  style?: HeroStyle; // the look made in the mirror (people, build, colours), drawn on every card
  full?: boolean; // the Hearthkeeper Pass (paid, one time): pet and the other full-version features
  pet?: Pet; // the hearthling that hatches with the pass and grows with real wins
  expedition?: Expedition; // the pass's seven-day chapter, one stage per day with a real win
  week?: { key: string; xp: number }; // Hearthlight earned this ISO week, for the Hearth Board
  shared?: string; // the day (dayKey) a worry was last told to the Keeper: sharing it grows the hero once a day
  boss?: Boss | null; // the week's Warlord: monsters left standing band together; each head is still a real to-do
  bossWeek?: string; // ISO week key of the last Warlord, so one gathers at most once a week
  bossesSlain?: number;
};

/** The Hollow Warlord binds real monsters (never hides them): finishing each bound to-do cuts one head. */
export type Boss = { ids: number[]; heads: number; formed: string };
export const BOSS_XP = 60;
export const BOSS_GOLD = 30;

/** Replaced with the player's private hero-page link by the turn runner (it owns the token and the site URL). */
export const PROFILE_URL = "{{PROFILE_URL}}";
/** Replaced with the hero's private calendar feed (webcal://...) by the turn runner, like PROFILE_URL. */
export const CALENDAR_URL = "{{CALENDAR_URL}}";
/** Replaced by the turn runner with this hero's place on the Hearth Board (it can read the other heroes). */
export const RANK_LINE = "{{RANK_LINE}}";
/** Replaced by the turn runner with the Keeper's counsel (a model reply, or a fixed careful one in a crisis). */
export const COUNSEL_LINE = "{{COUNSEL_LINE}}";

// ---------- gear: monsters drop it, the hero wears it ----------

export type Slot = "head" | "body" | "hands" | "weapon" | "trinket";
export const SLOTS: Slot[] = ["head", "body", "hands", "weapon", "trinket"];
const SLOT_NAME: Record<Slot, [string, string]> = { head: ["Head", "头"], body: ["Body", "身"], hands: ["Hands", "手"], weapon: ["Weapon", "武器"], trinket: ["Trinket", "饰品"] };
export type Gear = { id: string; slot: Slot; emoji: string; name: string; zh: string; stat: Stat; bonus: number };
export const GEAR: Record<string, Gear> = {};
const G = (kind: Kind, slot: Slot, emoji: string, name: string, zh: string, stat: Stat, bonus = 1) => {
  GEAR[kind] = { id: kind, slot, emoji, name, zh, stat, bonus };
};
G("hydra", "head", "🪖", "Hydra-Scale Helm", "九头蛇鳞盔", "str");
G("golem", "body", "👕", "Freshly Laundered Tunic", "洗得发亮的布衣", "dex");
G("spirit", "trinket", "📿", "Locket of Missing", "思念吊坠", "cha");
G("dragon", "weapon", "🗡️", "Deadline Blade", "截止日之刃", "str", 2);
G("mimic", "body", "🧥", "Packing-Tape Cloak", "胶带披风", "con");
G("basilisk", "trinket", "🪙", "Basilisk Coin", "蛇怪金币", "int");
G("swarm", "hands", "🧤", "Debugger's Gloves", "除虫手套", "int");
G("lich", "head", "🎓", "Lich's Cap of Learning", "巫妖学士帽", "int", 2);
G("troll", "trinket", "🏅", "Troll-Slayer Medal", "屠魔奖章", "con");
G("wyrm", "weapon", "🔧", "Wyrm Wrench", "屠龙扳手", "str");
G("wraith", "trinket", "🔕", "Silencing Charm", "静音护符", "cha");
G("kraken", "hands", "🧽", "Kraken-Grip Sponge", "海妖海绵", "dex");
G("elemental", "weapon", "🧹", "Broom of Sweeping", "横扫扫帚", "dex");
G("ogre", "trinket", "🗝️", "Appointment Key", "预约钥匙", "wis");
G("banshee", "head", "🎧", "Banshee Earmuffs", "女妖耳罩", "cha");
G("goblin", "weapon", "🥖", "Baguette of Plenty", "丰饶法棍", "dex");
G("imp", "weapon", "🍳", "Frying Pan of Valor", "勇气平底锅", "con");
G("slime", "hands", "🧤", "Slime-Proof Gloves", "防黏手套", "dex");
G("mandrake", "head", "🌸", "Mandrake Crown", "曼德拉花冠", "wis");
G("owl", "body", "🌙", "Moonweave Pajamas", "月光睡衣", "con", 2);
G("shade", "trinket", "✨", "Shard of Shadow", "暗影碎片", "wis");

/** Gear the hero wears, slot order. */
export function worn(p: Player): Gear[] {
  return SLOTS.map((s) => p.gear?.[s]).filter((id): id is string => !!id && !!GEAR[id]).map((id) => GEAR[id]);
}

// ---------- attributes: real wins raise D&D-style stats ----------

export type Stat = "str" | "dex" | "con" | "int" | "wis" | "cha";
export const STATS: Stat[] = ["str", "dex", "con", "int", "wis", "cha"];
const STAT_OF: Partial<Record<Kind, Stat>> = {
  hydra: "str", dragon: "str", mimic: "str", wyrm: "str", ogre: "str",
  goblin: "dex", slime: "dex", imp: "dex", kraken: "dex", elemental: "dex", golem: "dex", shade: "dex",
  troll: "con", owl: "con",
  lich: "int", swarm: "int", basilisk: "int",
  mandrake: "wis",
  spirit: "cha", banshee: "cha", wraith: "cha",
};
const STAT_LABEL: Record<Stat, [string, string]> = {
  str: ["heavy quests", "重任务"], dex: ["chores", "家务杂事"], con: ["streak, workouts, sleep", "连胜、运动、睡眠"],
  int: ["study, code, bills", "学习、代码、账单"], wis: ["steps cut, worries shared", "拆完的步骤、说出的烦恼"], cha: ["calls, messages, family", "电话、消息、家人"],
};

/** Each attribute starts at 8 and grows with real wins (cap 20). CON also counts the streak. */
export function stats(p: Player): Record<Stat, number> {
  const f = p.feats ?? {};
  const out = {} as Record<Stat, number>;
  const g = worn(p);
  for (const k of STATS) {
    const fromGear = g.filter((x) => x.stat === k).reduce((a, x) => a + x.bonus, 0);
    out[k] = Math.min(20, 8 + (f[k] ?? 0) + (k === "con" ? p.streak : 0) + fromGear);
  }
  return out;
}

function feat(p: Player, k: Stat, n = 1) {
  p.feats = { ...(p.feats ?? {}), [k]: (p.feats?.[k] ?? 0) + n };
}

// ---------- shop: every item does something real ----------

export type Item = { id: string; emoji: string; name: string; zh: string; price: number; what: string; whatZh: string };
export const ITEMS: Item[] = [
  { id: "potion", emoji: "🧪", name: "Focus Potion", zh: "专注药水", price: 15, what: "25-minute focus timer. I text you when it wears off.", whatZh: "25 分钟专注计时，到点我发消息给你。" },
  { id: "scroll", emoji: "📜", name: "Scroll of Splitting", zh: "分裂卷轴", price: 10, what: "Splits any monster into 3 small steps.", whatZh: "把任何怪物拆成 3 个小步骤。" },
  { id: "shield", emoji: "🛡️", name: "Rest Shield", zh: "休息之盾", price: 20, what: "One monster won't grow tonight. Rest is allowed.", whatZh: "选一只怪物今晚不长大。休息也是允许的。" },
  { id: "treat", emoji: "🍩", name: "Real Treat", zh: "真实奖励", price: 40, what: "A real-life reward. Go get that coffee, you earned it.", whatZh: "现实里的奖励：去买那杯咖啡，你值得。" },
  { id: "mirror", emoji: "", name: "Mirror of Rebirth", zh: "重生之镜", price: 50, what: "For one day, the mirror in your room lets you choose your people again.", whatZh: "一天之内，你房间里的镜子允许你重新选择种族。" },
];

export type Effect = { type: "screen" | "bubble"; name: string };

export type CardMonster = { emoji: string; kind?: string; name: string; level: number; max: number; dead?: boolean; heads?: number; cut?: number };
export type Card = {
  kind: "encounter" | "victory" | "hero" | "reminder" | "dawn" | "menu";
  banner: string;
  monsters: CardMonster[];
  hero: { level: number; title: string; into: number; need: number; streak: number; slain: number; gold?: number; name?: string; stats?: Record<Stat, number>; gear?: string[]; look?: "hero_m" | "hero_f"; style?: HeroStyle };
  lines: string[];
};
export type Reply = { text: string; effect?: Effect; card?: Card };
export type Outcome = { player: Player; replies: Reply[]; intent: string };

/**
 * `answer`: a model-written reply to a question. `intent`: what the model understood the message to mean,
 * used instead of the rules when present (the rules still run when the model is off or slow).
 */
export type Ctx = { now: Date; rng: () => number; stepsFor?: (task: string) => string[] | undefined; answer?: string; intent?: Parsed; tz?: string;
  /** The word a Stripe receipt shows; texting "unlock <word>" opens the full version. Unset = nothing unlocks. */
  unlockWord?: string };

const MAX_BOARD = 12;
const MAX_LEVEL = 9;
const DEFAULT_TZ = "America/New_York";

const isZh = (p: Player) => p.lang === "zh";
/** Pick the line in the player's language. */
const S = (p: Player, en: string, zh: string) => (isZh(p) ? zh : en);

// ---------- hero math ----------

export function xpToNext(level: number): number {
  return 50 + 20 * (level - 1);
}

export function xpIntoLevel(total: number): { level: number; into: number; need: number } {
  let level = 1;
  let xp = total;
  while (xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
  }
  return { level, into: xp, need: xpToNext(level) };
}

export function levelFromXp(xp: number): number {
  return xpIntoLevel(xp).level;
}

export function title(level: number): string {
  if (level >= 12) return "Legend";
  if (level >= 8) return "Champion";
  if (level >= 5) return "Knight";
  if (level >= 3) return "Squire";
  return "Wanderer";
}

const TITLE_ZH: Record<string, string> = { Legend: "传奇", Champion: "勇者", Knight: "骑士", Squire: "侍从", Wanderer: "流浪者" };
const titleFor = (p: Player, level: number) => (isZh(p) ? TITLE_ZH[title(level)] : title(level));

// ---------- days ----------

export function dayKey(now: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

export function newPlayer(id: string, ctx: Ctx, tz = DEFAULT_TZ): Player {
  return {
    id, createdAt: ctx.now.toISOString(), xp: 0, monsters: [], nextId: 1, slain: 0,
    day: dayKey(ctx.now, tz), lastWinDay: null, streak: 0, winsToday: 0, optedOut: false,
    pending: null, tz, chatId: null, reminders: [], gold: 10, bag: { potion: 1 }, menu: null, lang: "en",
  };
}

// ---------- the look: bars, banners, cards ----------

export function bar(filled: number, total: number, on = "▰", off = "▱"): string {
  const f = Math.max(0, Math.min(total, Math.round(filled)));
  return on.repeat(f) + off.repeat(Math.max(0, total - f));
}

// a plain capital heading: rule characters around it wrapped into broken lines on narrow phones
export const banner = (s: string) => s;

/** A monster's name in the player's language. */
const mn = (p: Player, m: Monster) => (isZh(p) && m.zh ? m.zh : m.name);
const tag = (p: Player, m: Monster) => `${mn(p, m)} Lv${m.level}`;
// the to-do rides along so a playful name ("Spirit of Missing") never hides what it was ("call mom")
const todoOf = (m: Monster) => { const t = (m.task || "").trim(); return t.length > 32 ? `${t.slice(0, 31)}…` : t; };
const row = (p: Player, m: Monster) => `${tag(p, m)}  ${"▰".repeat(m.level)}${todoOf(m) ? ` · ${todoOf(m)}` : ""}`;
const itemName = (p: Player, it: Item) => S(p, it.name, it.zh);
const when = (p: Player, at: Date, now: Date) => (isZh(p) ? whenLabelZh(at, now, p.tz) : whenLabel(at, now, p.tz));
const clk = (p: Player, at: Date) => (isZh(p) ? clockZh(at, p.tz) : clock(at, p.tz));

function boardText(p: Player): string {
  return p.monsters.map((m, i) => `${i + 1}. ${row(p, m)}${nextHead(m) ? `\n    ↳ ${S(p, "next", "下一步")}: ${nextHead(m)}` : ""}`).join("\n");
}

function nextHead(m: Monster): string | null {
  if (!m.steps?.length) return null;
  return m.steps[m.cut ?? 0] ?? null;
}

function xpBar(p: Player): string {
  const { into, need } = xpIntoLevel(p.xp);
  return `XP ${bar((into / need) * 10, 10)} ${into}/${need}`;
}

const heroName = (p: Player) => p.name || S(p, "Hero", "英雄");

function sheetText(p: Player): string {
  const { level } = xpIntoLevel(p.xp);
  const st = stats(p);
  const rows = STATS.map((k) => `【${k.toUpperCase()}】${String(st[k]).padStart(2, " ")}  ${S(p, STAT_LABEL[k][0], STAT_LABEL[k][1])}`).join("\n");
  return (
    `${banner(S(p, "CHARACTER SHEET", "角色卡"))}\n` +
    `${heroName(p)} · Lv${level} ${titleFor(p, level)}\n${xpBar(p)}\n` +
    `${S(p, `Streak ${p.streak}`, `连胜 ${p.streak}`)} · ${S(p, `Slain ${p.slain}`, `击败 ${p.slain}`)} · ${gold(p)}g\n\n${rows}\n\n` +
    // only what is worn, on one line (the card shows the empty slots)
    (() => {
      const on = SLOTS.map((sl) => (p.gear?.[sl] ? GEAR[p.gear[sl]!] : undefined)).filter((g): g is NonNullable<typeof g> => !!g);
      return on.length
        ? `${S(p, "Wearing", "装备")}: ${on.map((g) => `${S(p, g.name, g.zh)} (${g.stat.toUpperCase()} +${g.bonus})`).join(" · ")}`
        : S(p, "No gear yet. Monsters drop it when they fall.", "还没有装备。打倒怪物时会掉落。");
    })() +
    S(p, `\n\nText "profile" and I'll send the link to your hero page on the web.`, "\n\n发「主页」看网页版英雄档案。") +
    (p.name ? "" : S(p, `\n\nUnnamed. Text "name Aria" to choose your name.`, "\n\n还没有名字。发「我叫 阿瑞亚」给自己起个名字。"))
  );
}

function heroCard(p: Player): Card["hero"] {
  const { level, into, need } = xpIntoLevel(p.xp);
  return { level, title: title(level), into, need, streak: p.streak, slain: p.slain, gold: gold(p), name: p.name, stats: stats(p), gear: worn(p).map((g) => g.slot), look: p.look, style: p.style };
}

const cardMon = (m: Monster, dead = false): CardMonster => ({
  emoji: m.emoji, kind: m.kind, name: m.name, level: m.level, max: Math.max(m.level, 5), dead,
  heads: m.steps?.length, cut: m.cut ?? 0,
});

function card(p: Player, kind: Card["kind"], bannerText: string, monsters: CardMonster[], lines: string[] = []): Card {
  return { kind, banner: bannerText, monsters: monsters.slice(0, 4), hero: heroCard(p), lines };
}

function gold(p: Player): number { return p.gold ?? 0; }

/** The main menu is a tavern, MUD style: a room, what is here, and the obvious exits. */
function menuText(p: Player): string {
  const { level } = xpIntoLevel(p.xp);
  const bagCount = Object.values(p.bag ?? {}).reduce((a, b) => a + b, 0);
  const traps = (p.reminders ?? []).length;
  const n = p.monsters.length;
  if (isZh(p)) {
    const board = n ? `任务板上钉着 ${n} 张告示。` : "任务板空空的，等你把今天的任务钉上去。";
    return (
      `${banner("沉睡巨龙酒馆")}\n荒野边上一间温暖的酒馆，炉火噼啪作响。${board}\n` +
      `[${heroName(p)} · Lv${level} ${titleFor(p, level)} · ${gold(p)}g]\n\n` +
      `明显的出口：\n` +
      `1. 任务板 (${n})\n` +
      `2. 角色卡\n` +
      `3. 商人\n` +
      `4. 行囊 (${bagCount})\n` +
      `5. 陷阱 (${traps})\n` +
      `6. 冒险者指南\n` +
      `7. 语言 Language\n\n` +
      `回一个数字，或者直接告诉我今天的任务。`
    );
  }
  const board = n ? `${n} notice${n === 1 ? " is" : "s are"} pinned to the quest board.` : "The quest board is empty, waiting for today's quests.";
  return (
    `${banner("THE SLEEPING DRAGON")}\nA warm tavern at the edge of the wilds. The fire crackles. ${board}\n` +
    `[${heroName(p)} · Lv${level} ${title(level)} · ${gold(p)}g]\n\n` +
    `Obvious exits:\n` +
    `1. Quest board (${n})\n` +
    `2. Character sheet\n` +
    `3. Merchant\n` +
    `4. Pack (${bagCount})\n` +
    `5. Traps (${traps})\n` +
    `6. Adventurer's guide\n` +
    `7. Language 语言\n\n` +
    `Reply a number, or tell me today's quests.`
  );
}

/** The menu as a pixel card: an old RPG command window. Labels stay English (pixel font). */
function menuCard(p: Player): Card {
  const bagCount = Object.values(p.bag ?? {}).reduce((a, b) => a + b, 0);
  return card(p, "menu", "THE SLEEPING DRAGON", [], [
    `QUEST BOARD (${p.monsters.length})`, "CHARACTER", "MERCHANT", `PACK (${bagCount})`, `TRAPS (${(p.reminders ?? []).length})`, "GUIDE", "LANGUAGE",
  ]);
}

const menuReply = (p: Player, prefix = ""): Reply => ({ text: prefix + menuText(p), card: menuCard(p) });

const langText = (p: Player) =>
  `${banner("LANGUAGE · 语言")}\n1. English\n2. 中文\n\n${S(p, "Reply 1 or 2.", "回 1 或 2。")}`;

function shopText(p: Player): string {
  return (
    `${banner(S(p, "THE MERCHANT", "商人"))}\n${S(p, `A hooded merchant spreads her wares on the counter. "Gold well spent, ${heroName(p)}."`, `一位戴兜帽的商人把货摊在柜台上。「${heroName(p)}，钱要花在刀刃上。」`)}  ${gold(p)}g\n\n` +
    ITEMS.map((it, i) => `${i + 1}. ${itemName(p, it)} · ${it.price}g\n    ${S(p, it.what, it.whatZh)}`).join("\n") +
    `\n\n${S(p, "Reply a number to buy. 0 = menu.", "回数字购买，0 = 菜单。")}`
  );
}

function bagText(p: Player): string {
  const have = ITEMS.filter((it) => (p.bag?.[it.id] ?? 0) > 0);
  if (!have.length) return `${banner(S(p, "PACK", "行囊"))}\n${S(p, `Empty. ${gold(p)}g. Text "shop" to buy something.`, `空的。${gold(p)}g。发「商店」去买点东西。`)}`;
  return (
    `${banner(S(p, "PACK", "行囊"))}\n` + have.map((it, i) => `${i + 1}. ${itemName(p, it)} ×${p.bag![it.id]}`).join("\n") +
    `\n\n${S(p, "Reply a number to use one. 0 = menu.", "回数字使用，0 = 菜单。")}`
  );
}

const COUNT = ["Zero", "A", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const COUNT_ZH = ["零", "一", "两", "三", "四", "五", "六", "七", "八"];
const CIRCLED = ["①", "②", "③", "④", "⑤"];

const helpText = (p: Player) =>
  isZh(p)
    ? `${banner("战斗指南")}\n` +
      "• 发你要做的事，用逗号隔开 → 出现怪物\n" +
      "• 「晚上7点洗衣服」→ 我设个陷阱，到点发消息叫你\n" +
      "• 「洗衣服做完了」/「完成 2」→ 打倒它\n" +
      "• 「砍 报税」→ 砍掉大怪物的一个头（完成一步）\n" +
      "• 「跳过 报税」→ 撤退（它今晚会长大）\n" +
      "• 「召唤首领」→ 挑战本周督军：它的每个头都是你的一件待办\n" +
      "• 「状态」→ 角色卡 ·「主页」→ 网页英雄档案 ·「菜单」→ 全部选项\n" +
      "• 「English」→ switch to English"
    : `${banner("HOW TO FIGHT")}\n` +
      "• Text to-dos, commas between → monsters appear\n" +
      "• \"laundry at 7pm\" → I set a trap and text you then (\"calendar\" puts traps in your phone calendar)\n" +
      "• \"laundry done\" / \"done 2\" → strike it down\n" +
      "• \"hit tax\" → cut one head off a big one\n" +
      "• \"skip tax\" → retreat (it grows overnight)\n" +
      "• \"summon boss\" → face the week's Warlord: each head is one of your to-dos\n" +
      "• \"status\" → character sheet · \"profile\" → your hero page · \"menu\" → everything\n" +
      "• \"中文\" → 切换到中文";

const TZ_NAMES: Record<string, string> = {
  et: "America/New_York", est: "America/New_York", edt: "America/New_York", eastern: "America/New_York", "new york": "America/New_York", ny: "America/New_York",
  ct: "America/Chicago", cst: "America/Chicago", cdt: "America/Chicago", central: "America/Chicago", chicago: "America/Chicago",
  mt: "America/Denver", mst: "America/Denver", mdt: "America/Denver", mountain: "America/Denver", denver: "America/Denver",
  pt: "America/Los_Angeles", pst: "America/Los_Angeles", pdt: "America/Los_Angeles", pacific: "America/Los_Angeles", la: "America/Los_Angeles", "san francisco": "America/Los_Angeles", sf: "America/Los_Angeles",
  london: "Europe/London", uk: "Europe/London", paris: "Europe/Paris", berlin: "Europe/Berlin", tokyo: "Asia/Tokyo", shanghai: "Asia/Shanghai", beijing: "Asia/Shanghai", china: "Asia/Shanghai", "hong kong": "Asia/Hong_Kong", singapore: "Asia/Singapore", sydney: "Australia/Sydney", lagos: "Africa/Lagos",
  美东: "America/New_York", 东部: "America/New_York", 纽约: "America/New_York", 美中: "America/Chicago", 美西: "America/Los_Angeles", 西部: "America/Los_Angeles", 洛杉矶: "America/Los_Angeles", 旧金山: "America/Los_Angeles",
  北京: "Asia/Shanghai", 上海: "Asia/Shanghai", 中国: "Asia/Shanghai", 香港: "Asia/Hong_Kong", 台北: "Asia/Taipei", 东京: "Asia/Tokyo", 新加坡: "Asia/Singapore", 伦敦: "Europe/London",
};

function tzShort(tz: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(now).find((x) => x.type === "timeZoneName")?.value ?? tz;
  } catch { return tz; }
}

// ---------- parsing ----------

const STOP_EXACT = ["STOP", "UNSUBSCRIBE", "OPTOUT", "CANCEL", "END", "QUIT"];

function isStop(raw: string): boolean {
  const t = raw.trim();
  if (STOP_EXACT.includes(t)) return true;
  const l = t.toLowerCase().replace(/[.!。！]+$/, "");
  return /^opt[\s-]?out$/.test(l) || ["stop", "unsubscribe", "stop texting me", "stop messaging me", "leave me alone", "退订", "别发了", "不要再发了"].includes(l);
}

const DONE_PRE = /^(?:done(?: with)?|did|finished|completed?|killed|slayed?|beat|defeated|crushed|✅|☑️|✔️|x)\s+(.+)$/iu;
const DONE_POST = /^(.+?)\s+(?:is |are )?(?:done|finished|complete|completed|✅|☑️|✔️|dead|slain)[!. ]*$/iu;
const HIT_PRE = /^(?:started(?: on)?|working on|hit|cut|attack|progress on|half(?: done)?(?: with)?|chipped at|began|step done(?: on)?)\s+(.+)$/iu;
const HIT_POST = /^(.+?)\s+(?:started|in progress|half done|halfway|step done)[!. ]*$/iu;
const SKIP_PRE = /^(?:skip(?:ped)?|flee(?: from)?|run from|postpone|not today:?)\s+(.+)$/iu;
const SKIP_POST = /^(.+?)\s+(?:later|skipped|can wait)[!. ]*$/iu;
// Chinese: "洗衣服做完了", "搞定 2", "砍 报税", "报税做了一步", "跳过 报税", "报税明天再说"
const DONE_PRE_ZH = /^(?:搞定了?|干掉了?|打败了?|击败了?|做完了?|完成了)\s*(.+)$/u;
const DONE_POST_ZH = /^(.+?)\s*(?:做完了|完成了|搞定了|弄完了|做好了|干完了|洗完了|打完了|写完了|交了|结束了|✅)[!！。~～ ]*$/u;
const HIT_PRE_ZH = /^(?:砍|攻击|砍掉|开始做?|做了一步)\s*(.+)$/u;
const HIT_POST_ZH = /^(.+?)\s*(?:开始了|做了一步|做了一半|进行中|砍了一刀)[!！。 ]*$/u;
const SKIP_PRE_ZH = /^(?:跳过|逃跑|撤退|今天不做)\s*(.+)$/u;
const SKIP_POST_ZH = /^(.+?)\s*(?:明天再说|以后再说|先不做|跳过)[!！。 ]*$/u;

const YES = ["yes", "y", "yep", "yeah", "yup", "ok", "okay", "sure", "do it", "confirm", "👍", "set it", "please", "yes please", "好", "好的", "好啊", "是", "是的", "行", "可以", "嗯", "嗯嗯", "对", "要", "设吧", "没问题"];
const NO = ["no", "n", "nope", "nah", "don't", "dont", "never mind", "nevermind", "不", "不要", "不用", "算了", "不了", "别"];

const LANG_ASK = /^(?:language|languages|lang|change language|switch language|语言|换语言|切换语言|改语言|选语言)$/;
const TO_ZH = /^(?:中文|chinese|汉语|普通话|简体中文|switch to chinese|in chinese|用中文|说中文|换成中文|切换中文|切换到中文)$/;
const TO_EN = /^(?:english|英文|英语|switch to english|in english|用英文|说英文|换成英文|切换英文|切换到英文|en)$/;
const MENTIONS_LANG = /language|chinese|english|语言|中文|英文|英语|汉语/i;

/** A question, not a to-do: "can I change the language?", "可以换语言吗", "how does this work". */
export function isQuestion(text: string): boolean {
  const t = text.trim();
  if (/[?？]\s*$/.test(t)) return true;
  if (/(?:吗|嘛|呢|么)[。！!~～\s]*$/.test(t)) return true;
  if (/^(?:怎么|怎样|为什么|为啥|什么是|如何|能不能|可不可以|是不是|有没有|你是|你能|你会)/.test(t)) return true;
  return /^(?:what|how|why|can|could|would|is|are|does|do you|will you|who|where|should i)\b\s+\S+/i.test(t);
}

export type Parsed =
  | { t: "stop" } | { t: "start"; style?: HeroStyle | null } | { t: "help" } | { t: "status" } | { t: "yes" } | { t: "no" }
  | { t: "tz"; zone: string | null }
  | { t: "heads"; target: string | null }
  | { t: "act"; action: "done" | "hit" | "skip"; target: string | null }
  | { t: "pick"; nums: number[] }
  | { t: "menu" } | { t: "shop" } | { t: "bag" } | { t: "traps" } | { t: "calendar" }
  | { t: "lang"; to: Lang | null }
  | { t: "question"; text: string }
  | { t: "name"; name: string }
  | { t: "profile"; reset: boolean }
  | { t: "look"; to: "hero_m" | "hero_f" | null; style?: HeroStyle | null; words?: string }
  | { t: "rank" } | { t: "plan" } | { t: "boss"; summon: boolean } | { t: "clear" } | { t: "counsel"; text: string } | { t: "unlock"; word: string } | { t: "pet"; name?: string } | { t: "expedition"; fresh: boolean }
  | { t: "buy"; what: string } | { t: "use"; what: string; target: string | null }
  | { t: "todos"; text: string };

function parse(raw: string): Parsed {
  const text = raw.trim();
  const l = text.toLowerCase().replace(/[!.?！。？~～]+$/, "").trim();
  if (isStop(text)) return { t: "stop" };
  // "START look elf wheat plum midnight": the web's Text START button carries the hero made in the mirror
  const sl = l.match(/^(?:start|开始)[\s·,:|\-]+look\s+([a-z][a-z\s-]{2,80})$/);
  if (sl) return { t: "start", style: parseLook(sl[1]) };
  if (["start", "begin", "play", "hi", "hello", "hey", "yo", "new game", "开始", "你好", "嗨", "哈喽", "开始游戏"].includes(l)) return { t: "start" };
  if (["help", "?", "？", "commands", "how", "how to play", "帮助", "怎么玩", "玩法", "指南", "战斗指南"].includes(l)) return { t: "help" };
  if (["status", "stats", "me", "hero", "monsters", "状态", "英雄", "英雄状态", "我的状态", "怪物"].includes(l)) return { t: "status" };
  if (["map", "board", "quests", "list", "quest board", "任务板", "任务", "清单"].includes(l)) return { t: "status" };
  if (l === "inventory") return { t: "bag" };
  if (["menu", "m", "main menu", "0", "菜单", "主菜单"].includes(l)) return { t: "menu" };
  if (["shop", "store", "market", "商店", "商城"].includes(l)) return { t: "shop" };
  if (["bag", "items", "backpack", "背包", "道具"].includes(l)) return { t: "bag" };
  if (["traps", "reminders", "alarms", "陷阱", "提醒"].includes(l)) return { t: "traps" };
  if (["calendar", "cal", "ics", "add to calendar", "日历", "加到日历"].includes(l)) return { t: "calendar" };
  const pn = raw.trim().match(/^(?:name pet|pet name|宠物叫|给宠物起名)\s+(.{1,20})$/i);
  if (pn) return { t: "pet", name: pn[1].trim() };
  const nm = text.match(/^(?:name|my name is|call me|我叫|叫我|我的名字是|名字)\s*[:：]?\s*(.{1,30})$/i);
  if (nm) {
    const name = nm[1].replace(/[^\p{L}\p{N} '\-]/gu, "").trim().slice(0, 16);
    if (name) return { t: "name", name };
  }
  if (/^(?:profile|my profile|hero page|my page|web|website|link|主页|我的主页|档案|英雄主页|网页|链接)$/.test(l)) return { t: "profile", reset: false };
  if (/^(?:new link|reset link|new profile link|换链接|新链接|重置链接)$/.test(l)) return { t: "profile", reset: true };
  const lk = l.match(/^(?:look|外观|换外观|形象)\s*([12])?$/);
  if (lk) return { t: "look", to: lk[1] === "1" ? "hero_m" : lk[1] === "2" ? "hero_f" : null };
  const ul = l.match(/^(?:unlock|解锁)\s+(\S{3,40})$/);
  if (ul) return { t: "unlock", word: ul[1] };
  if (/^(?:pet|my pet|hearthling|宠物|我的宠物|炉灵)$/.test(l)) return { t: "pet" };
  if (/^(?:expedition|expeditions|adventure|远征|探险)$/.test(l)) return { t: "expedition", fresh: false };
  if (/^(?:rank|ranking|leaderboard|hearth board|top|排名|排行榜|榜单)$/.test(l)) return { t: "rank" };
  if (/^(?:plan|plan my day|today'?s plan|what first|规划|今天做什么|今日计划|排一下)$/.test(l)) return { t: "plan" };
  if (/^(?:summon|challenge|fight|call)(?: the)? (?:boss|warlord)(?: now)?$|^(?:召唤首领|挑战首领|召唤boss|挑战boss)$/.test(l)) return { t: "boss", summon: true };
  if (/^(?:clear board|clear the board|clear all|clear quests|wipe board|清空任务板|清空任务|清空)$/.test(l)) return { t: "clear" };
  if (/^(?:boss|warlord|the warlord|weekly boss|首领|boss战|周首领)$/.test(l)) return { t: "boss", summon: false };
  const tk = raw.trim().match(/^(?:talk|keeper|counsel|vent|倾诉|聊聊|谈心|守炉人)[\s,:：，]+([\s\S]{2,500})$/i);
  if (tk) return { t: "counsel", text: tk[1].trim() };
  if (/^(?:new expedition|next expedition|新远征|下一章)$/.test(l)) return { t: "expedition", fresh: true };
  const lw = l.match(/^(?:look|外观)\s+([a-z][a-z\s-]{2,80})$/);
  if (lw) return { t: "look", to: null, style: parseLook(lw[1]), words: lw[1] };
  if (LANG_ASK.test(l)) return { t: "lang", to: null };
  if (TO_ZH.test(l)) return { t: "lang", to: "zh" };
  if (TO_EN.test(l)) return { t: "lang", to: "en" };
  const buy = l.match(/^(?:buy|买)\s*(.+)$/);
  if (buy && !/^(?:菜|东西|日用品|水果|牛奶)/.test(buy[1])) return { t: "buy", what: buy[1] };
  const use = l.match(/^(?:use|drink|read|cast)\s+(?:a |the |my )?(\S+)(?:\s+(?:on\s+)?(.+))?$/) ?? l.match(/^(?:用|使用|喝)\s*(药水|卷轴|盾|奖励|\S+?)(?:\s+(?:对|给)?\s*(.+))?$/);
  if (use) return { t: "use", what: use[1], target: use[2] ?? null };
  if (YES.includes(l)) return { t: "yes" };
  if (NO.includes(l)) return { t: "no" };
  const tz = l.match(/^(?:time ?zone|tz|i'?m in|i live in|时区|我在)\s*:?\s*(.+)$/);
  if (tz) return { t: "tz", zone: TZ_NAMES[tz[1].trim()] ?? (tz[1].includes("/") ? tz[1].trim() : null) };
  const heads = l.match(/^(?:next|what'?s next|steps|heads|下一步|步骤)(?:\s+(?:for|on)?\s*(.+))?$/);
  if (heads) return { t: "heads", target: heads[1] ?? null };
  if (["done", "did it", "finished", "killed it", "✅", "☑️", "✔️", "做完了", "完成了", "搞定了", "搞定", "好了", "完成"].includes(l)) return { t: "act", action: "done", target: null };
  if (["skip", "flee", "run", "not today", "跳过", "撤退", "逃跑"].includes(l)) return { t: "act", action: "skip", target: null };
  if (["started", "hit", "cut", "attack", "step done", "砍", "攻击", "做了一步"].includes(l)) return { t: "act", action: "hit", target: null };
  if (/^[\d\s,&and，和]+$/.test(l) && /\d/.test(l)) return { t: "pick", nums: (l.match(/\d+/g) || []).map(Number) };
  if (MENTIONS_LANG.test(text) && (isQuestion(text) || /换|切换|改|switch|change/i.test(text))) return { t: "lang", to: null };
  if (isQuestion(text)) return { t: "question", text };
  const tries: [RegExp, "done" | "hit" | "skip"][] = [
    [DONE_PRE, "done"], [HIT_PRE, "hit"], [SKIP_PRE, "skip"],
    [DONE_POST, "done"], [HIT_POST, "hit"], [SKIP_POST, "skip"],
    [DONE_POST_ZH, "done"], [HIT_POST_ZH, "hit"], [SKIP_POST_ZH, "skip"],
    [DONE_PRE_ZH, "done"], [HIT_PRE_ZH, "hit"], [SKIP_PRE_ZH, "skip"],
  ];
  for (const [re, action] of tries) {
    const m = text.match(re);
    if (m && /^(?:get|gotta|need|have|must|make|should|want|要|得|需要|必须)/i.test(m[1])) break; // "get taxes done" is a to-do
    if (m) return { t: "act", action, target: m[1].trim() };
  }
  return { t: "todos", text };
}

export function splitTodos(text: string): string[] {
  return text
    .split(/\n|,|;|，|、|；|。|•|\s+&\s+|\s+and\s+|\s+then\s+/i)
    .map((s) =>
      s
        .replace(/^\s*(?:[-*]|\d+[.)、]\s*|today:?|to-?dos?:?|tasks?:?|i need to|i have to|need to|gotta|must|remind me to|remind me|今天要?|待办[:：]?|我要|我得|要|得|还要|然后)\s*/i, "")
        .replace(/[.!！]+$/, "")
        .trim(),
    )
    .filter((s) => s.length >= (hasCJK(s) ? 1 : 2) && s.length <= 80 && /\p{L}/u.test(s))
    .slice(0, 8);
}

/** The to-dos a message would spawn (used to fetch model-written steps before the turn). */
export function todoPreview(raw: string): string[] {
  const p = parse(raw);
  if (p.t !== "todos") return [];
  return splitTodos(p.text);
}

/** What the rules make of a message, so the turn runner can decide whether to ask the model. */
export function ruleIntent(raw: string): Parsed["t"] {
  return parse(raw).t;
}

/** Find which monsters a phrase like "laundry", "2", "1 and 3", "tax, dishes", "洗衣服" points at. */
export function resolve(p: Player, target: string): { ids: number[]; ambiguous: Monster[] } {
  const ids: number[] = [];
  let ambiguous: Monster[] = [];
  const parts = target.split(/,|，|、|\s+and\s+|\s+&\s+|和/i).map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const n = part.match(/^#?(\d+)$/);
    if (n) {
      const m = p.monsters[Number(n[1]) - 1];
      if (m) ids.push(m.id);
      continue;
    }
    let best = 0;
    let hits: Monster[] = [];
    const score = (m: Monster): number => {
      if (hasCJK(part)) {
        // Chinese: shared characters with the task or the Chinese name ("洗衣" ~ "洗衣服").
        const hay = m.task + (m.zh ?? "");
        const chars = [...new Set([...part.replace(/[的了吧啊呀\s]/g, "")])];
        const shared = chars.filter((c) => hay.includes(c)).length;
        return shared >= Math.min(2, chars.length) ? shared : 0;
      }
      const want = words(part).map(stem).filter((w) => !["the", "a", "my", "it", "of", "to", "for", "on", "remind", "me"].includes(w));
      const have = new Set([...words(m.task), ...words(m.name)].map(stem));
      return want.filter((w) => have.has(w)).length;
    };
    for (const m of p.monsters) {
      const s = score(m);
      if (s > best) { best = s; hits = [m]; }
      else if (s === best && s > 0) hits.push(m);
    }
    if (hits.length === 1) ids.push(hits[0].id);
    else if (hits.length > 1) ambiguous = hits;
  }
  return { ids: [...new Set(ids)], ambiguous };
}

// ---------- the turn ----------

/** Plain text only: the line never sends emoji (pictures live on the battle cards). */
export function stripEmoji(t: string): string {
  return t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]\s?/gu, "").replace(/[ \t]+\n/g, "\n");
}

export function play(prev: Player | null, id: string, raw: string, ctx: Ctx): Outcome {
  const out = playTurn(prev, id, raw, ctx);
  return { ...out, replies: out.replies.map((r) => ({ ...r, text: stripEmoji(r.text) })) };
}

function playTurn(prev: Player | null, id: string, raw: string, ctx: Ctx): Outcome {
  const isNew = !prev;
  // A new hero starts in the time zone the caller knows (the browser's, on the web); iMessage keeps the default.
  const startTz = ctx.tz && validTz(ctx.tz) ? ctx.tz : undefined;
  const p: Player = prev ? structuredClone(prev) : newPlayer(id, ctx, startTz);
  if (prev && startTz && !p.tzTold && p.tz !== startTz) p.tz = startTz;
  p.reminders ??= [];
  p.lang ??= "en";
  const parsed = ctx.intent ?? parse(raw);

  if (parsed.t === "stop") {
    p.optedOut = true;
    p.pending = null;
    return { player: p, replies: [], intent: "stop" };
  }
  p.optedOut = false;
  p.lastSeen = ctx.now.toISOString();

  const replies: Reply[] = [];

  // Someone writing in Chinese gets Chinese, unless they picked a language on purpose.
  if (!p.langSet && hasCJK(raw) && p.lang !== "zh" && parsed.t !== "lang") {
    p.lang = "zh";
    if (!isNew) replies.push({ text: "已切换到中文。想用英文就发 English。" });
  }

  const dawn = rollover(p, ctx);
  if (dawn) replies.push({ text: dawn });
  if (dawn) { const rise = formBoss(p, ctx, false); if (rise) replies.push(rise); }

  // the look made on the web arrives with START: wear it (colours always; the people only if not chosen yet)
  if (parsed.t === "start" && parsed.style && (!p.style || p.style.race === parsed.style.race)) {
    p.style = parsed.style;
    p.look = sheetOf(parsed.style);
  }

  if (isNew && parsed.t !== "todos" && parsed.t !== "lang" && parsed.t !== "name") {
    replies.push({
      text: S(p,
        "Life is an RPG. But you are the hero.\n\n" +
        "The Keeper of the Sleeping Dragon looks up from the fire: \"Our realm lives on Hearthlight, and it only comes from deeds finished in your world. What does yours need done today?\"\n\n" +
        "Text your quests, commas between:\nlaundry at 7pm, tax form, call mom\n\nAlso: menu · name Aria · 中文",
        "人生是一场 RPG，而你是主角。\n\n" +
        "沉睡巨龙酒馆的守炉人从炉火边抬起头：「我们的世界靠炉光活着，而炉光只来自你在现实里做完的事。你的世界今天需要做什么？」\n\n" +
        "把任务发给我，用逗号隔开：\n晚上7点洗衣服，报税，给妈妈打电话\n\n还可以：菜单 · 我叫 阿瑞亚 · English",
      ),
      card: menuCard(p),
    });
    return { player: p, replies, intent: "welcome" };
  }

  // A bare number inside a menu navigates; a pending "which one?" question wins over menus.
  const menu = p.menu;
  if (parsed.t !== "pick" && parsed.t !== "menu") p.menu = null;
  if (parsed.t === "pick" && menu && !p.pending && parsed.nums.length === 1) {
    return menuPick(p, menu, parsed.nums[0], replies, ctx);
  }

  const pend = p.pending;
  switch (parsed.t) {
    case "start":
    case "menu":
      p.menu = "main";
      replies.push(menuReply(p, parsed.t === "start" ? S(p, "Welcome back, Hero.\n\n", "欢迎回来，英雄。\n\n") : ""));
      return { player: p, replies, intent: "menu" };

    case "lang": {
      if (!parsed.to) {
        p.menu = "lang";
        replies.push({ text: langText(p) });
        return { player: p, replies, intent: "lang-ask" };
      }
      return setLang(p, parsed.to, replies, isNew);
    }

    case "name": {
      p.name = parsed.name;
      const { level } = xpIntoLevel(p.xp);
      replies.push({ text: S(p, `So be it. Hail, ${p.name} the ${title(level)}!`, `好。向你致敬，${titleFor(p, level)}${p.name}！`) });
      return { player: p, replies, intent: "name" };
    }

    case "calendar": {
      const n = (p.reminders ?? []).filter((r) => (r.kind ?? "trap") === "trap" && new Date(r.at) >= ctx.now).length;
      replies.push({
        text: S(p,
          `${banner("TRAPS IN YOUR CALENDAR")}\nTap to subscribe; every trap you set shows up with an alarm, and it stays in sync:\n${CALENDAR_URL}\n\n${n ? `${n} trap${n === 1 ? "" : "s"} waiting now.` : `No traps yet. Text "laundry at 7pm" to set one.`} The link is private, like your hero page.`,
          `${banner("陷阱进日历")}\n点一下订阅，你设的每个陷阱都会带闹钟出现在日历里，自动同步：\n${CALENDAR_URL}\n\n${n ? `现在有 ${n} 个陷阱在等着。` : "还没有陷阱。发「晚上7点洗衣服」就能设一个。"}这个链接是私人的，和英雄主页一样。`,
        ),
      });
      return { player: p, replies, intent: "calendar" };
    }

    case "profile": {
      if (parsed.reset) p.web = undefined; // the turn runner mints a new token; the old link stops working
      replies.push({
        text: S(p,
          `${banner("YOUR REALM")}\nYour hero page, the whole world in full color:\n${PROFILE_URL}\n\nIt's private: anyone with the link can look, nobody can change it. The only way to grow it is out here, in real life. Text "new link" to replace it.`,
          `${banner("你的王国")}\n你的英雄主页，完整的世界都在这里：\n${PROFILE_URL}\n\n这是私人链接：有链接的人能看，但谁都改不了。让它成长的唯一办法，是在现实里做事。发「新链接」可以换一个。`,
        ),
      });
      return { player: p, replies, intent: "profile" };
    }

    case "unlock": {
      const ok = !!ctx.unlockWord && parsed.word.toLowerCase() === ctx.unlockWord.toLowerCase();
      if (!ok) {
        replies.push({ text: S(p, `The Keeper turns the word over and shakes her head. "That's not a word I know, Hero." Check the receipt for the exact word.`, "守炉人想了想，摇摇头：「这个词我不认识，英雄。」请对照收据上的口令。") });
        return { player: p, replies, intent: "unlock-bad" };
      }
      if (p.full) {
        replies.push({ text: S(p, "Your Hearthkeeper Pass is already in your pack, Hero. Thank you, truly.", "你的守炉人通行证已经在行囊里了，英雄。真心谢谢你。") });
        return { player: p, replies, intent: "unlock-again" };
      }
      p.full = true;
      p.pet = p.pet ?? { name: S(p, "Spark", "小火花"), wins: 0, born: ctx.now.toISOString() };
      p.expedition = p.expedition ?? startExpedition(0);
      replies.push({
        text: S(p,
          `${banner("HEARTHKEEPER PASS")}\nThe Keeper sets a warm egg by your fire. "Something has been waiting for a hero like you."\n\nYour next real win hatches it. It grows only when you do.\nText "pet" to check on it, "name pet Pip" to name it.\n\nYour first expedition begins too: the Whispering Woods, one stage for every day you win something real. Text "expedition" to see the road.\n\nThank you for keeping the realm alight.`,
          `${banner("守炉人通行证")}\n守炉人把一颗温热的蛋放在你的炉火边。「它一直在等一位像你这样的英雄。」\n\n你下一次在现实里打赢，它就会孵出来。你成长，它才成长。\n发「宠物」看看它，发「宠物叫 小豆」给它起名。\n\n你的第一次远征也开始了：低语森林。每天在现实里赢一次，就前进一段。发「远征」看看前路。\n\n谢谢你让这个世界的炉火继续亮着。`,
        ),
        effect: { type: "screen", name: "sparkles" },
      });
      return { player: p, replies, intent: "unlock" };
    }

    case "pet": {
      if (!p.full || !p.pet) {
        replies.push({ text: S(p, "No pet by your hearth yet. A hearthling egg comes with the Hearthkeeper Pass (the full version), and it grows only with your real wins.", "你的炉火边还没有宠物。炉灵蛋随守炉人通行证（完整版）一起送来，只靠你在现实里的胜利长大。") });
        return { player: p, replies, intent: "pet-none" };
      }
      if (parsed.name) {
        p.pet.name = parsed.name.slice(0, 20);
        replies.push({ text: S(p, `${p.pet.name} it is. It flickers happily at the sound of its name.`, `就叫${p.pet.name}。听到名字，它开心地闪了闪。`) });
        return { player: p, replies, intent: "pet-name" };
      }
      const st = stageInfo(p.pet), next = toNext(p.pet);
      replies.push({ text: S(p,
        `${banner(p.pet.name.toUpperCase())}\n${p.pet.name} is ${st.en}. Real wins together: ${p.pet.wins}.${next ? `\n${next} more to grow.` : ""}`,
        `${banner(p.pet.name)}\n${p.pet.name}现在是${st.zh}。一起赢过：${p.pet.wins} 次。${next ? `\n再赢 ${next} 次就会长大。` : ""}`) });
      return { player: p, replies, intent: "pet" };
    }

    case "rank": {
      replies.push({ text: `${banner(S(p, "THE HEARTH BOARD", "炉光榜"))}\n${RANK_LINE}` });
      return { player: p, replies, intent: "rank" };
    }

    case "clear": {
      // plans change: take every notice off the board, no XP, no shame. Traps for them go too.
      const n = p.monsters.length;
      const ids = new Set(p.monsters.map((m) => m.id));
      p.monsters = [];
      p.reminders = (p.reminders ?? []).filter((r) => r.monsterId === null || !ids.has(r.monsterId));
      if (p.boss) p.bossWeek = undefined; // a Warlord sent away unbeaten may be called again
      p.boss = null;
      p.pending = null;
      replies.push({ text: n
        ? S(p, `You take all ${n} notice${n === 1 ? "" : "s"} down from the quest board. Plans change; that's allowed. No XP lost.\n\nText today's quests when you're ready.`, `你把 ${n} 张告示都从任务板上取了下来。计划会变，这没关系，经验不会减少。\n\n准备好了就把今天的任务发给我。`)
        : S(p, "The quest board is already clear, Hero.", "任务板已经是空的了，英雄。") });
      return { player: p, replies, intent: "clear" };
    }

    case "boss": {
      bossTidy(p);
      if (p.boss) { replies.push(bossReply(p, S(p, "THE HOLLOW WARLORD", "空心督军"), "")); return { player: p, replies, intent: "boss" }; }
      if (!parsed.summon) {
        replies.push({ text: S(p,
          `${banner("THE HOLLOW WARLORD")}\nNo Warlord stands against you yet. Once a week, monsters left standing for two nights band together under one: every head is one of your real to-dos.\n\nText "summon boss" to challenge your board now.`,
          `${banner("空心督军")}\n现在还没有督军。每周一次，熬过两晚还没打倒的怪物会聚到一位督军麾下：它的每个头都是你真实的一件待办。\n\n发「召唤首领」，现在就挑战你的任务板。`) });
        return { player: p, replies, intent: "boss-none" };
      }
      const r = formBoss(p, ctx, true);
      if (r) { replies.push(r); return { player: p, replies, intent: "boss-summon" }; }
      const done = p.bossWeek === weekKey(dayKey(ctx.now, p.tz));
      replies.push({ text: done
        ? S(p, "You already faced this week's Warlord. A new one gathers on Monday.", "这周的督军你已经面对过了。下周一会有新的督军集结。")
        : S(p, "A Warlord needs at least two monsters to command. Text me more of today's quests first.", "督军至少要统领两只怪物。先多发几件今天的任务给我。") });
      return { player: p, replies, intent: "boss-none" };
    }

    case "plan": {
      if (!p.full) {
        replies.push({ text: S(p, "Plan my day comes with the Hearthkeeper Pass (the full version): the Keeper picks today's best three quests and puts them in order for you.", "「今日规划」随守炉人通行证（完整版）开放：守炉人从任务板里挑出今天最该做的三件，替你排好顺序。") });
        return { player: p, replies, intent: "plan-none" };
      }
      if (!p.monsters.length) {
        replies.push({ text: S(p, "Your board is clear, Hero. Text me today's quests and I'll plan them.", "任务板是空的，英雄。把今天的任务发给我，我来排。") });
        return { player: p, replies, intent: "plan" };
      }
      replies.push({ text: planText(p, ctx) });
      return { player: p, replies, intent: "plan" };
    }

    case "counsel": {
      // Telling the Keeper what weighs on you is brave, and it counts: once a day it grows the hero (WIS +1, +10 XP).
      const today = dayKey(ctx.now, p.tz);
      let grow = "";
      if (p.shared !== today) {
        p.shared = today;
        feat(p, "wis");
        const before = levelFromXp(p.xp);
        p.xp += 10;
        const wk = weekKey(today);
        p.week = p.week?.key === wk ? { key: wk, xp: p.week.xp + 10 } : { key: wk, xp: 10 };
        const up = levelFromXp(p.xp) > before ? S(p, ` You reach Lv${levelFromXp(p.xp)}!`, ` 你升到了 Lv${levelFromXp(p.xp)}！`) : "";
        grow = S(p,
          `\n\n${banner("BURDEN SHARED")}\nSaying it out loud is a strength. WIS +1 (now ${stats(p).wis}) · +10 XP.${up}\n${xpBar(p)}`,
          `\n\n${banner("说出来了")}\n把烦恼说出口，本身就是一种力量。智慧 +1（现在 ${stats(p).wis}）· +10 XP。${up}\n${xpBar(p)}`);
      }
      replies.push({ text: COUNSEL_LINE + grow });
      return { player: p, replies, intent: "counsel" };
    }

    case "expedition": {
      if (!p.full || !p.expedition) {
        replies.push({ text: S(p, "Expeditions come with the Hearthkeeper Pass (the full version): a seven-day chapter where every day you win something real takes you one stage deeper, ending at a boss made of the quest you put off longest.", "远征随守炉人通行证（完整版）开放：七天一章，每天在现实里赢一次就前进一段，终点的 boss 由你拖得最久的那件事化成。") });
        return { player: p, replies, intent: "expedition-none" };
      }
      if (parsed.fresh) {
        if (!p.expedition.done) {
          replies.push({ text: S(p, "Finish the road you're on first, Hero. ", "先走完脚下这条路吧，英雄。") + expeditionStatus(p.expedition, isZh(p)) });
          return { player: p, replies, intent: "expedition" };
        }
        p.expedition = startExpedition(p.expedition.chapter + 1);
      }
      replies.push({ text: expeditionStatus(p.expedition, isZh(p)) });
      return { player: p, replies, intent: "expedition" };
    }

    case "look": {
      if (parsed.words !== undefined) {
        const st = parsed.style;
        if (!st) {
          replies.push({ text: S(p, `The mirror doesn't know that look. Try: look elf wheat plum midnight (people, then colours), or make one in the mirror upstairs on the web.`, "镜子认不出这个样子。试试：look elf wheat plum midnight（先种族，再颜色），或者在网页楼上的镜子里捏一个。") });
          return { player: p, replies, intent: "look-unknown" };
        }
        const reborn = !!p.rebirthUntil && new Date(p.rebirthUntil) > ctx.now;
        if (p.style && p.style.race !== st.race && !reborn) {
          const was = RACES.find((x) => x.id === p.style!.race)!;
          replies.push({ text: S(p, `Your people were chosen when you first woke: you are ${was.name}. The merchant's Mirror of Rebirth (50g) lets you choose again. Colours you can change any time.`, `你醒来时就选定了种族：${was.zh}。商人的重生之镜（50g）能让你重新选择。颜色随时可以换。`) });
          return { player: p, replies, intent: "look-locked" };
        }
        if (p.style && p.style.race !== st.race && reborn) p.rebirthUntil = undefined;
        p.style = st;
        p.look = sheetOf(st);
        const race = RACES.find((x) => x.id === st.race)!;
        replies.push({
          text: S(p, `The mirror ripples, and there you are: ${lookWords(st).replace(/^\S+/, race.name)}. Every card and your room upstairs will show you like this.`, `镜面泛起涟漪，镜中的你：${race.zh}，${lookWords(st).split(" ").slice(1).join(" ")}。以后每张卡和你楼上的房间都会是这个样子。`),
          card: card(p, "hero", "HERO", []),
        });
        return { player: p, replies, intent: "look" };
      }
      if (!parsed.to) {
        replies.push({ text: S(p,
          `${banner("YOUR LOOK")}\n${p.style ? `Now: ${lookWords(p.style)}\n\n` : ""}Make yourself in the mirror upstairs on the web, then tap its "wear it" button. Or text a look yourself: people, then colours.\nlook human chestnut forest crimson\nlook beastfolk fox snow river crimson`,
          `${banner("外观")}\n${p.style ? `现在：${lookWords(p.style)}\n\n` : ""}在网页楼上的镜子里捏好，点「穿上这身」就行。也可以直接发：先种族，再颜色。\nlook human chestnut forest crimson\nlook beastfolk fox snow river crimson`) });
        return { player: p, replies, intent: "look-ask" };
      }
      p.look = parsed.to;
      replies.push({ text: S(p, `Done. You look like a true ${parsed.to === "hero_m" ? "wayfarer" : "ranger"} now.`, "好了，换上新样子。") });
      return { player: p, replies, intent: "look" };
    }

    case "question": {
      const answer = ctx.answer?.trim();
      replies.push({
        text: answer
          ? `${answer}`
          : S(p,
            "The Keeper smiles and pours you something warm. \"Out here I only know quests, Hero.\"\n• list to-dos with commas: they become monsters\n• \"laundry done\": strike one down\n• \"menu\": merchant, pack, traps, language",
            "守炉人笑了笑，给你倒了杯热的。「在这儿，我只懂任务，英雄。」\n• 要做的事用逗号隔开：它们会变成怪物\n• 「洗衣服做完了」：打倒一只\n• 「菜单」：商人、行囊、陷阱、语言",
          ),
      });
      return { player: p, replies, intent: "question" };
    }

    case "shop":
      p.menu = "shop";
      replies.push({ text: shopText(p) });
      return { player: p, replies, intent: "shop" };

    case "bag":
      p.menu = "bag";
      replies.push({ text: bagText(p) });
      return { player: p, replies, intent: "bag" };

    case "traps": {
      const list = upcomingTraps(p, ctx);
      replies.push({
        text: `${banner(S(p, "TRAPS", "陷阱"))}\n` + (list.length
          ? list.map((r) => `${r}`).join("\n")
          : S(p, `No traps set. Text "laundry at 7pm" to set one.`, "还没有陷阱。发「晚上7点洗衣服」就能设一个。")),
      });
      return { player: p, replies, intent: "traps" };
    }

    case "buy": {
      const it = findItem(parsed.what);
      if (!it) { p.menu = "shop"; replies.push({ text: shopText(p) }); return { player: p, replies, intent: "shop" }; }
      return buy(p, it, replies);
    }

    case "use": {
      const it = findItem(parsed.what);
      if (!it) { p.menu = "bag"; replies.push({ text: bagText(p) }); return { player: p, replies, intent: "bag" }; }
      return useItem(p, it, parsed.target, replies, ctx);
    }

    case "help":
      replies.push({ text: helpText(p) });
      return { player: p, replies, intent: "help" };

    case "status":
      replies.push({
        text: `${sheetText(p)}\n\n` +
          (p.monsters.length ? `${banner(S(p, "ON THE BOARD", "任务板"))}\n${boardText(p)}` : S(p, "The board is clear. Text me new to-dos when you're ready.", "任务板是空的。准备好了就发新的待办给我。")) +
          trapsText(p, ctx),
        card: card(p, "hero", "HERO", p.monsters.map((m) => cardMon(m))),
      });
      return { player: p, replies, intent: "status" };

    case "tz": {
      if (!parsed.zone || !validTz(parsed.zone)) {
        replies.push({ text: S(p, "I don't know that time zone. Try: time zone PT, ET, CT, MT, London, Tokyo.", "我不认识这个时区。试试：时区 北京、美东、美西、伦敦。") });
        return { player: p, replies, intent: "tz-miss" };
      }
      p.tz = parsed.zone;
      p.tzTold = true;
      replies.push({ text: S(p, `Got it. Your clock is ${tzShort(p.tz, ctx.now)} now (${clock(ctx.now, p.tz)}).`, `好的，你的时区改成 ${tzShort(p.tz, ctx.now)}，现在是${clockZh(ctx.now, p.tz)}。`) });
      return { player: p, replies, intent: "tz" };
    }

    case "yes": {
      if (pend?.action === "remind") return setTrap(p, pend.monsterId, new Date(pend.at), replies, ctx);
      if (pend && pend.ids.length === 1) { p.pending = null; return act(p, pend.action, pend.ids, replies, ctx); }
      replies.push({ text: p.monsters.length ? `${S(p, "Ready when you are, Hero.", "随时出发，英雄。")}\n${boardText(p)}` : S(p, "Text me a to-do and we'll begin.", "发一件要做的事给我，我们就开始。") });
      return { player: p, replies, intent: "yes-none" };
    }

    case "no": {
      p.pending = null;
      replies.push({ text: pend ? S(p, "No trap. The monster stays where it is.", "不设陷阱，怪物留在原地。") : S(p, "All right, Hero.", "好的，英雄。") });
      return { player: p, replies, intent: "no" };
    }

    case "heads": {
      const list = parsed.target ? resolve(p, parsed.target).ids.map((i) => p.monsters.find((m) => m.id === i)!).filter(Boolean) : p.monsters;
      const big = list.filter((m) => m.steps?.length);
      if (big.length === 0) {
        const easy = list[0] ?? [...p.monsters].sort((a, b) => a.level - b.level)[0];
        replies.push({ text: easy ? S(p, `Start with the weakest: ${tag(p, easy)}. One move, then text "${shortName(easy)} done".`, `先打最弱的：${tag(p, easy)}。动手做一步，然后发「${shortName(easy)}做完了」。`) : S(p, "The board is clear, Hero.", "任务板是空的，英雄。") });
        return { player: p, replies, intent: "heads" };
      }
      replies.push({ text: big.slice(0, 2).map((m) => headsText(p, m)).join("\n\n") });
      return { player: p, replies, intent: "heads" };
    }

    case "pick": {
      if (!pend || pend.action === "remind") {
        replies.push({ text: p.monsters.length ? `${S(p, `Tell me what you did, Hero, e.g. "done ${parsed.nums[0] || 1}".`, `告诉我你做了什么，比如「完成 ${parsed.nums[0] || 1}」。`)}\n\n${boardText(p)}` : S(p, "The board is clear. Text me a to-do first.", "任务板是空的，先发一件要做的事给我。") });
        return { player: p, replies, intent: "pick-none" };
      }
      const chosen = parsed.nums.map((n) => p.monsters[n - 1]?.id).filter((x): x is number => x !== undefined);
      p.pending = null;
      return act(p, pend.action, chosen, replies, ctx);
    }

    case "act": {
      p.pending = null;
      if (p.monsters.length === 0) {
        if (parsed.action === "done" && parsed.target) {
          spawn(p, [parsed.target], ctx);
          return act(p, "done", [p.monsters[p.monsters.length - 1].id], replies, ctx, true);
        }
        replies.push({ text: S(p, "No monsters on the board yet, Hero. Text me your to-dos and they'll appear.", "任务板上还没有怪物。把要做的事发给我，它们就会出现。") });
        return { player: p, replies, intent: "act-empty" };
      }
      if (parsed.target === null) {
        if (p.monsters.length === 1) return act(p, parsed.action, [p.monsters[0].id], replies, ctx);
        p.pending = { action: parsed.action, ids: p.monsters.map((m) => m.id) };
        replies.push({ text: `${S(p, "Which one, Hero?", "哪一只，英雄？")}\n${boardText(p)}` });
        return { player: p, replies, intent: "ask" };
      }
      const { ids, ambiguous } = resolve(p, parsed.target);
      if (ids.length) return act(p, parsed.action, ids, replies, ctx);
      if (ambiguous.length) {
        p.pending = { action: parsed.action, ids: ambiguous.map((m) => m.id) };
        const list = p.monsters.map((m, i) => (ambiguous.includes(m) ? `${i + 1}. ${row(p, m)}` : null)).filter(Boolean).join("\n");
        replies.push({ text: `${S(p, "Which one, Hero?", "哪一只，英雄？")}\n${list}` });
        return { player: p, replies, intent: "ask" };
      }
      if (parsed.action === "done") {
        spawn(p, [parsed.target], ctx);
        return act(p, "done", [p.monsters[p.monsters.length - 1].id], replies, ctx, true);
      }
      replies.push({ text: `${S(p, `I can't find "${parsed.target}" on the board, Hero.`, `任务板上找不到「${parsed.target}」。`)}\n${boardText(p)}` });
      return { player: p, replies, intent: "act-miss" };
    }

    case "todos": {
      p.pending = null;
      // "laundry at 7" when the Laundry Golem is already on the board = set a trap for it.
      const whole = parseWhen(parsed.text, ctx.now, p.tz);
      if (whole && whole.rest) {
        const { ids } = resolve(p, whole.rest);
        if (ids.length === 1 && splitTodos(parsed.text).length === 1) return askTrap(p, ids[0], whole.at, replies, ctx);
      }
      const items = splitTodos(parsed.text);
      if (items.length === 0) {
        replies.push({ text: helpText(p) });
        return { player: p, replies, intent: "help" };
      }
      const room = MAX_BOARD - p.monsters.length;
      if (room <= 0) {
        replies.push({ text: `${S(p, `The board is full (${MAX_BOARD} monsters), Hero. Defeat one first.`, `任务板满了（${MAX_BOARD} 只），先打倒一只吧。`)}\n${boardText(p)}` });
        return { player: p, replies, intent: "full" };
      }
      let trap: { task: string; at: Date } | null = null;
      const tasks = items.slice(0, room).map((it) => {
        const w = parseWhen(it, ctx.now, p.tz);
        if (w && w.rest.length >= (hasCJK(w.rest) ? 1 : 2)) {
          if (!trap) trap = { task: w.rest, at: w.at };
          return w.rest;
        }
        return it;
      });
      const born = spawn(p, tasks, ctx);
      const n = born.length;
      const head = S(p, n === 1 ? "A monster appears!" : `${COUNT[n] ?? n} monsters appear!`, `出现了${COUNT_ZH[n] ?? n}只怪物！`);
      const cardHead = n === 1 ? "A MONSTER APPEARS" : `${(COUNT[n] ?? String(n)).toUpperCase()} MONSTERS APPEAR`;
      const tip = p.slain === 0 && !trap ? S(p, `\n\nDo one, then text "${shortName(born[0])} done".`, `\n\n做完一件，就发「${shortName(born[0])}做完了」。`) : "";
      replies.push({
        text: `${banner(S(p, "ENCOUNTER", "遭遇战"))}\n${head}\n${born.map((m) => row(p, m)).join("\n")}${tip}`,
        card: card(p, "encounter", cardHead, born.map((m) => cardMon(m))),
      });
      const big = born.filter((m) => m.steps?.length).slice(0, 2);
      if (big.length) replies.push({ text: big.map((m) => headsText(p, m)).join("\n\n") });
      if (trap) {
        const t = trap as { task: string; at: Date };
        const m = born.find((x) => x.task === t.task) ?? born[0];
        p.pending = { action: "remind", monsterId: m.id, at: t.at.toISOString() };
        replies.push({ text: trapQuestion(p, m, t.at, ctx) });
      }
      return { player: p, replies, intent: "spawn" };
    }
  }
}

function setLang(p: Player, to: Lang, replies: Reply[], isNew = false): Outcome {
  p.lang = to;
  p.langSet = true;
  p.menu = "main";
  const hello = to === "zh"
    ? "好的，接下来用中文。\n\n" + (isNew ? "人生是一场 RPG，而你是主角。把今天要做的事发给我，用逗号隔开。\n试试：晚上7点洗衣服，报税，给妈妈打电话\n\n" : "")
    : "English it is.\n\n" + (isNew ? "Life is an RPG. But you are the hero. Text me today's to-dos, commas between them.\nTry: laundry at 7pm, tax form, call mom\n\n" : "");
  replies.push(menuReply(p, hello));
  return { player: p, replies, intent: "lang" };
}

function validTz(tz: string): boolean {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}

export function shortName(m: Monster): string {
  if (hasCJK(m.task)) return m.task.replace(/\s+/g, "").replace(/^.*?(?:之前|以前)/, "").slice(0, 6) || m.task.slice(0, 6);
  const filler = ["do", "my", "the", "a", "an", "to", "go", "get", "finally", "some", "with", "and", "for", "of"];
  return words(m.task).filter((w) => !filler.includes(w)).slice(0, 2).join(" ") || words(m.task)[0] || "1";
}

function headsText(p: Player, m: Monster): string {
  const steps = m.steps ?? [];
  const cut = m.cut ?? 0;
  const lines = steps.map((s, i) => (i < cut ? `× ${s} ${S(p, "(cut)", "（已砍）")}` : `${CIRCLED[i]} ${s}`));
  const left = steps.length - cut;
  return isZh(p)
    ? `${mn(p, m)}还有 ${left} 个头，一次砍一个：\n${lines.join("\n")}\n每做完一步，发「砍 ${shortName(m)}」。`
    : `The ${m.name} has ${left} head${left === 1 ? "" : "s"}. Cut them one at a time:\n${lines.join("\n")}\nText "hit ${shortName(m)}" after each one.`;
}

/** "7:00 PM tomorrow, Sun Dec 13 (EST)": the full day, date and zone, so a reminder is never set for the wrong time. */
function fullWhen(p: Player, at: Date, now: Date): string {
  const date = new Intl.DateTimeFormat(isZh(p) ? "zh-CN" : "en-US", { timeZone: p.tz, weekday: "short", month: "short", day: "numeric" }).format(at);
  return S(p, `${when(p, at, now)}, ${date} (${tzShort(p.tz, now)})`, `${when(p, at, now)}（${date}，${tzShort(p.tz, now)}）`);
}

function trapQuestion(p: Player, m: Monster, at: Date, ctx: Ctx): string {
  const zone = p.tzTold ? "" : S(p, `\nWrong time zone? Text "time zone PT" (or ET, CT, London…) first.`, `\n时区不对？先发「时区 北京」或「时区 美西」。`);
  return S(p,
    `Set a trap for the ${m.name} at ${fullWhen(p, at, ctx.now)}? I'll text you when it stirs. (yes / no)`,
    `${fullWhen(p, at, ctx.now)}给${mn(p, m)}设个陷阱？它一动我就发消息叫你。（好 / 不用）`,
  ) + zone;
}

function askTrap(p: Player, monsterId: number, at: Date, replies: Reply[], ctx: Ctx): Outcome {
  const m = p.monsters.find((x) => x.id === monsterId)!;
  p.pending = { action: "remind", monsterId, at: at.toISOString() };
  replies.push({ text: trapQuestion(p, m, at, ctx) });
  return { player: p, replies, intent: "ask-trap" };
}

function setTrap(p: Player, monsterId: number, at: Date, replies: Reply[], ctx: Ctx): Outcome {
  p.pending = null;
  const m = p.monsters.find((x) => x.id === monsterId);
  if (!m) {
    replies.push({ text: S(p, "That monster is already gone. No trap needed.", "那只怪物已经不在了，不用设陷阱。") });
    return { player: p, replies, intent: "trap-gone" };
  }
  if (at.getTime() <= ctx.now.getTime()) {
    replies.push({ text: S(p, "That time has passed, Hero. Send a new one, like \"laundry at 8pm\".", "这个时间已经过了。换一个，比如「晚上8点洗衣服」。") });
    return { player: p, replies, intent: "trap-late" };
  }
  p.reminders = (p.reminders ?? []).filter((r) => r.monsterId !== monsterId);
  p.reminders.push({ id: p.nextId++, monsterId, label: m.name, at: at.toISOString() });
  p.tzTold = true;
  replies.push({ text: S(p, `Trap set. At ${when(p, at, ctx.now)} I'll text you when the ${m.name} stirs.`, `陷阱设好了。${when(p, at, ctx.now)}${mn(p, m)}一动，我就发消息叫你。`) });
  return { player: p, replies, intent: "trap" };
}

function upcomingTraps(p: Player, ctx: Ctx): string[] {
  return (p.reminders ?? [])
    .filter((r) => Date.parse(r.at) > ctx.now.getTime())
    .map((r) => {
      const m = p.monsters.find((x) => x.id === r.monsterId);
      const label = m ? mn(p, m) : r.kind === "focus" ? S(p, "Focus Potion", "专注药水") : r.label;
      return S(p, `${label} at ${when(p, new Date(r.at), ctx.now)}`, `${label}：${when(p, new Date(r.at), ctx.now)}`);
    });
}

function trapsText(p: Player, ctx: Ctx): string {
  const list = upcomingTraps(p, ctx);
  if (!list.length) return "";
  return `\n\n${S(p, "Traps", "陷阱")}: ${list.join(S(p, ", ", "；"))}`;
}

function spawn(p: Player, items: string[], ctx: Ctx): Monster[] {
  const today = dayKey(ctx.now, p.tz);
  const born: Monster[] = [];
  for (const task of items) {
    const s = spawnFor(task);
    let name = s.name;
    let zh = s.zh;
    const same = p.monsters.filter((m) => m.name === name || m.name.startsWith(name + " ")).length;
    if (same > 0) {
      const suffix = ["", "II", "III", "IV", "V", "VI"][same] ?? String(same + 1);
      name = `${name} ${suffix}`;
      zh = `${zh} ${suffix}`;
    }
    const m: Monster = { id: p.nextId++, task, name, zh, emoji: s.emoji, kind: s.kind, level: s.level, grown: 0, born: today };
    if (s.level >= 3) {
      m.steps = ctx.stepsFor?.(task) ?? templateSteps(task, s.kind, hasCJK(task) || isZh(p) ? "zh" : "en");
      m.cut = 0;
    }
    p.monsters.push(m);
    born.push(m);
  }
  return born;
}

function act(p: Player, action: "done" | "hit" | "skip", ids: number[], replies: Reply[], ctx: Ctx, offBoard = false): Outcome {
  const targets = p.monsters.filter((m) => ids.includes(m.id));
  if (targets.length === 0) {
    replies.push({ text: `${S(p, "Pick a number from the board, Hero.", "从任务板上选一个数字。")}\n${boardText(p)}` });
    return { player: p, replies, intent: "act-miss" };
  }
  const before = levelFromXp(p.xp);
  const lines: string[] = [];
  const fallen: CardMonster[] = [];
  const fallenIds: number[] = [];
  const newTrophies: string[] = []; // first of their kind: they go up on the wall of the hero's room
  const petLines: string[] = [];
  let effect: Effect | undefined;

  if (action === "skip") {
    for (const m of targets) lines.push(S(p, `You fall back from the ${m.name}. It watches you go… and it will grow tonight.`, `你从${mn(p, m)}面前撤退了。它看着你离开……今晚它会长大。`));
    replies.push({ text: lines.join("\n") });
    return { player: p, replies, intent: "skip" };
  }

  let gained = 0;
  for (const m of targets) {
    const cut = m.cut ?? 0;
    const lastHead = m.steps && cut >= m.steps.length - 1;
    if (action === "hit" && m.steps && !lastHead) {
      const step = m.steps[cut];
      m.cut = cut + 1;
      if (m.level > 1) m.level -= 1;
      gained += 10;
      feat(p, "wis");
      lines.push(S(p,
        `You cut a head off the ${m.name}: ${step}. +10 XP\n${row(p, m)}\n↳ next: ${m.steps[m.cut]}`,
        `你砍掉了${mn(p, m)}的一个头：${step}。+10 XP\n${row(p, m)}\n↳ 下一步：${m.steps[m.cut]}`,
      ));
      continue;
    }
    if (action === "hit" && !m.steps && m.level > 1) {
      m.level -= 1;
      gained += 5;
      lines.push(S(p, `You wound the ${m.name}. +5 XP\n${row(p, m)}`, `你打伤了${mn(p, m)}。+5 XP\n${row(p, m)}`));
      continue;
    }
    const crit = ctx.rng() < 0.2;
    const xp = Math.round(10 * Math.max(m.level, 1) * (crit ? 1.5 : 1)) + (m.steps ? 10 : 0);
    const loot = 5 * Math.max(m.level, 1);
    p.gold = gold(p) + loot;
    gained += xp;
    p.slain += 1;
    p.monsters = p.monsters.filter((x) => x.id !== m.id);
    p.reminders = (p.reminders ?? []).filter((r) => r.monsterId !== m.id);
    fallen.push(cardMon(m, true));
    fallenIds.push(m.id);
    if (!p.trophies?.[m.kind]) newTrophies.push(mn(p, m));
    if (p.full && p.pet) { p.pet.wins += 1; const g = grewLine(p.pet, isZh(p)); if (g) petLines.push(g); }
    p.trophies = { ...(p.trophies ?? {}), [m.kind]: (p.trophies?.[m.kind] ?? 0) + 1 };
    feat(p, STAT_OF[m.kind] ?? "dex");
    if (m.steps) feat(p, "wis");
    const verb = offBoard
      ? S(p, `You slay a ${m.name} you never even told me about.`, `你打倒了一只没跟我提过的${mn(p, m)}。`)
      : m.steps && action === "hit"
        ? S(p, `You cut the last head off the ${m.name}.`, `你砍掉了${mn(p, m)}的最后一个头。`)
        : S(p, `You strike the ${m.name}.`, `你一击命中${mn(p, m)}。`);
    const up = STAT_OF[m.kind] ?? "dex";
    lines.push(`${verb}${crit ? S(p, " CRITICAL HIT!", " 暴击！") : ""}\n${mn(p, m)}  ${"▱".repeat(Math.max(m.level, 1))}  ${S(p, "defeated", "已击败")}\n+${xp} XP · +${loot}g · ${up.toUpperCase()} +1`);
    if (crit && !effect) effect = { type: "bubble", name: "slam" };
    const drop = dropFor(p, m, ctx);
    if (drop) lines.push(drop);
    win(p, ctx);
  }
  if (fallen.length) {
    lines.push(S(p, "Hearthlight flows back to the Sleeping Dragon.", "炉光流回了沉睡巨龙酒馆。"));
    if (p.full && p.pet) lines.push(petLines.length ? petLines.join("\n") : cheer(p.pet, isZh(p)));
    if (p.full && p.expedition) {
      const oldest = [...p.monsters].sort((a, b) => a.born.localeCompare(b.born))[0];
      const adv = advance(p.expedition, dayKey(ctx.now, p.tz), oldest ? oldest.task : null, isZh(p));
      if (adv) {
        lines.push(adv.line);
        if (adv.finished) { p.gold = gold(p) + 50; lines.push(S(p, `+50g for the road. Text "new expedition" when you're ready for the next chapter.`, "旅途奖励 +50g。准备好了就发「新远征」开始下一章。")); }
      }
    }
    if (newTrophies.length) {
      const where = p.web ? "" : S(p, ` Text "profile" to see it.`, "发「主页」去看看。");
      lines.push(S(p, `A new trophy hangs in your room upstairs: ${newTrophies.join(", ")}.${where}`, `你楼上的房间挂起了新的战利品：${newTrophies.join("、")}。${where}`));
    }
  }
  // the week's Warlord: each bound to-do that falls cuts a head; the last one fells it
  let bossFell = false;
  if (p.boss && fallenIds.some((id) => p.boss!.ids.includes(id))) {
    const left = p.monsters.filter((m) => p.boss!.ids.includes(m.id));
    const cutNow = fallenIds.filter((id) => p.boss!.ids.includes(id)).length;
    if (left.length === 0) {
      bossFell = true;
      gained += BOSS_XP;
      p.gold = gold(p) + BOSS_GOLD;
      p.bossesSlain = (p.bossesSlain ?? 0) + 1;
      feat(p, "cha");
      p.boss = null;
      lines.push(`\n${banner(S(p, "WARLORD SLAIN", "督军倒下"))}\n${S(p,
        `The Hollow Warlord's last head falls and the whole tavern stands up cheering. Every quest it held is done.\n+${BOSS_XP} XP · +${BOSS_GOLD}g · CHA +1`,
        `空心督军的最后一个头落地，整个酒馆都站起来欢呼。它统领的每件任务都完成了。\n+${BOSS_XP} XP · +${BOSS_GOLD}g · CHA +1`)}`);
    } else {
      p.boss.ids = left.map((m) => m.id);
      lines.push(S(p,
        `The Hollow Warlord loses ${cutNow === 1 ? "a head" : `${cutNow} heads`}! ${left.length} left: ${left.map((m) => todoOf(m) || mn(p, m)).join(", ")}.`,
        `空心督军被砍掉了${cutNow === 1 ? "一个头" : ` ${cutNow} 个头`}！还剩 ${left.length} 个：${left.map((m) => todoOf(m) || mn(p, m)).join("、")}。`));
    }
  }
  p.xp += gained;
  // Hearthlight this week, for the Hearth Board (resets each Monday)
  const wk = weekKey(dayKey(ctx.now, p.tz));
  p.week = p.week?.key === wk ? { key: wk, xp: p.week.xp + gained } : { key: wk, xp: gained };
  const after = levelFromXp(p.xp);
  let bannerText = fallen.length ? "VICTORY" : action === "hit" ? "A HEAD FALLS" : "STRUCK";
  if (after > before) {
    const newTitle = title(after) !== title(before) ? S(p, `\nYou are now a ${title(after)}.`, `\n你现在是${TITLE_ZH[title(after)]}了。`) : "";
    lines.push(`\n${banner(S(p, `LEVEL UP · Lv${after}`, `升级 · Lv${after}`))}${newTitle}`);
    effect = { type: "screen", name: "fireworks" };
    bannerText = `LEVEL UP · LV${after}`;
  }
  lines.push(xpBar(p));
  if (bossFell) { effect = { type: "screen", name: "fireworks" }; bannerText = "WARLORD SLAIN"; }
  if (fallen.length && p.monsters.length === 0) {
    lines.push(`\n${banner(S(p, "BOARD CLEARED", "任务板清空"))}\n${S(p, "The realm is quiet tonight, Hero.", "今晚王国一片安宁，英雄。")}`);
    effect = { type: "screen", name: "confetti" };
    bannerText = "BOARD CLEARED";
  } else if (fallen.length && p.monsters.length > 0) {
    const next = [...p.monsters].sort((a, b) => a.level - b.level)[0];
    lines.push(S(p, `${p.monsters.length} left. Weakest: ${tag(p, next)}`, `还剩 ${p.monsters.length} 只。最弱的：${tag(p, next)}`));
  }
  if (bossFell) bannerText = "WARLORD SLAIN"; // the bigger moment wins the card
  const shown = fallen.length ? [...fallen, ...p.monsters.map((m) => cardMon(m))] : targets.map((m) => cardMon(m));
  replies.push({ text: lines.join("\n"), effect, card: card(p, fallen.length ? "victory" : "encounter", bannerText, shown) });
  return { player: p, replies, intent: action };
}

/**
 * Today's three, in order: a trap that springs today first (it will text you anyway), then the quickest win to
 * warm up, then one head off the heaviest monster. Each comes with the exact words to text.
 */
function planText(p: Player, ctx: Ctx): string {
  const today = dayKey(ctx.now, p.tz);
  const traps = new Map((p.reminders ?? []).filter((r) => r.monsterId !== null && r.kind !== "focus" && dayKey(new Date(r.at), p.tz) === today).map((r) => [r.monsterId!, r.at]));
  const picked: { m: Monster; why: string; say: string }[] = [];
  const take = (m: Monster | undefined, why: string, say: string) => { if (m && !picked.some((x) => x.m.id === m.id)) picked.push({ m, why, say }); };
  const trapped = [...p.monsters].filter((m) => traps.has(m.id)).sort((a, b) => traps.get(a.id)!.localeCompare(traps.get(b.id)!))[0];
  if (trapped) take(trapped, S(p, `your trap springs at ${clock(new Date(traps.get(trapped.id)!), p.tz)}`, `陷阱${clockZh(new Date(traps.get(trapped.id)!), p.tz)}触发`), `${shortName(trapped)} done`);
  const easy = [...p.monsters].filter((m) => !picked.some((x) => x.m.id === m.id)).sort((a, b) => a.level - b.level)[0];
  take(easy, S(p, "the quickest win, to warm up", "最快的一仗，先热身"), `${shortName(easy ?? p.monsters[0])} done`);
  const heavy = [...p.monsters].filter((m) => !picked.some((x) => x.m.id === m.id)).sort((a, b) => b.level - a.level)[0];
  if (heavy) {
    const step = heavy.steps?.[heavy.cut ?? 0];
    take(heavy, step ? S(p, `just one head: ${step}`, `只砍一个头：${step}`) : S(p, "the big one, while you're warm", "趁热打这只大的"), step ? `hit ${shortName(heavy)}` : `${shortName(heavy)} done`);
  }
  const rows = picked.slice(0, 3).map((x, i) => S(p, `${i + 1}. ${tag(p, x.m)}, ${x.why}\n    text "${x.say}"`, `${i + 1}. ${tag(p, x.m)}，${x.why}\n    发「${x.say}」`));
  return S(p,
    `${banner("TODAY'S PLAN")}\nThe Keeper spreads your board on the table. "Three for today, Hero, in this order:"\n${rows.join("\n")}\n\n"Three is plenty. Anything more is a bonus."`,
    `${banner("今日规划")}\n守炉人把你的任务板摊在桌上：「今天就这三件，英雄，按这个顺序：」\n${rows.join("\n")}\n\n「三件就够了，多做的都是额外的奖励。」`);
}

/** About a third of victories drop the monster's gear (more for big ones). Better gear is worn at once; a spare is sold. */
function dropFor(p: Player, m: Monster, ctx: Ctx): string | null {
  const g = GEAR[m.kind];
  if (!g || ctx.rng() >= 0.25 + 0.07 * Math.min(m.level, 5)) return null;
  const nm = S(p, g.name, g.zh);
  const cur = p.gear?.[g.slot] ? GEAR[p.gear[g.slot]!] : undefined;
  if (cur && cur.bonus >= g.bonus) {
    p.gold = gold(p) + 5;
    return S(p, `It dropped ${nm}. You already wear ${cur.name}, so you sell it: +5g`, `它掉落了 ${nm}。你已经穿着 ${cur.zh}，于是卖掉了：+5g`);
  }
  p.gear = { ...(p.gear ?? {}), [g.slot]: g.id };
  return S(p,
    `It dropped ${nm}! You put it on. ${g.stat.toUpperCase()} +${g.bonus} (${SLOT_NAME[g.slot][0].toLowerCase()})`,
    `它掉落了 ${nm}！你穿上了。${g.stat.toUpperCase()} +${g.bonus}（${SLOT_NAME[g.slot][1]}）`,
  );
}

function win(p: Player, ctx: Ctx) {
  const today = dayKey(ctx.now, p.tz);
  if (p.lastWinDay === today) { p.winsToday += 1; return; }
  p.streak = p.lastWinDay && daysBetween(p.lastWinDay, today) === 1 ? p.streak + 1 : 1;
  p.lastWinDay = today;
  p.winsToday = 1;
}

/** Monsters that survived the night grow. Returns the dawn line, or null. */
function rollover(p: Player, ctx: Ctx): string | null {
  const today = dayKey(ctx.now, p.tz);
  const nights = daysBetween(p.day, today);
  p.day = today;
  if (nights <= 0) return null;
  p.winsToday = 0;
  if (p.lastWinDay && daysBetween(p.lastWinDay, today) > 1) p.streak = 0;
  const grew: string[] = [];
  for (const m of p.monsters) {
    if (m.shielded) {
      m.shielded = false;
      grew.push(S(p, `the ${m.name} slept behind your shield (Lv${m.level})`, `${mn(p, m)}在你的盾后睡了一晚（Lv${m.level}）`));
      continue;
    }
    if (m.level >= MAX_LEVEL) continue;
    m.level = Math.min(MAX_LEVEL, m.level + nights);
    m.grown += nights;
    grew.push(isZh(p) ? growthLineZh(mn(p, m), m.kind, m.level) : growthLine(m.name, m.kind, m.level, m.grown));
  }
  if (grew.length === 0) return null;
  const shown = grew.slice(0, 3);
  if (isZh(p)) {
    const more = grew.length > 3 ? `，还有 ${grew.length - 3} 只也变强了` : "";
    const whenZh = nights === 1 ? "你睡觉的时候" : `你离开的 ${nights} 天里`;
    return `${whenZh}，${shown.join("，")}${more}。`;
  }
  const more = grew.length > 3 ? ` (and ${grew.length - 3} more grew stronger)` : "";
  const whenEn = nights === 1 ? "While you slept" : `In the ${nights} days you were away`;
  const body = shown.length === 1 ? shown[0] : shown.slice(0, -1).join(", ") + " and " + shown[shown.length - 1];
  return `${whenEn}, ${body}${more}.`;
}

// ---------- the week's Warlord ----------

/** Forget bound monsters that left the board some other way; a Warlord with none left simply fades. */
function bossTidy(p: Player) {
  if (!p.boss) return;
  p.boss.ids = p.boss.ids.filter((id) => p.monsters.some((m) => m.id === id));
  if (p.boss.ids.length === 0) p.boss = null;
}

function bossStatus(p: Player): string {
  const bound = p.monsters.filter((m) => p.boss?.ids.includes(m.id));
  const cut = (p.boss?.heads ?? bound.length) - bound.length;
  return S(p,
    `The Hollow Warlord holds ${bound.length} of your quests${cut ? ` (${cut} head${cut === 1 ? "" : "s"} already cut)` : ""}:\n${bound.map((m) => `• ${row(p, m)}`).join("\n")}\nFinish them to fell it: +${BOSS_XP} XP, +${BOSS_GOLD}g.`,
    `空心督军统领着你的 ${bound.length} 件任务${cut ? `（已砍掉 ${cut} 个头）` : ""}：\n${bound.map((m) => `• ${row(p, m)}`).join("\n")}\n全部完成就能打倒它：+${BOSS_XP} XP，+${BOSS_GOLD}g。`);
}

function bossReply(p: Player, bannerText: string, lead: string): Reply {
  const bound = p.monsters.filter((m) => p.boss?.ids.includes(m.id));
  return { text: `${banner(bannerText)}\n${lead}${bossStatus(p)}`, card: card(p, "encounter", "THE HOLLOW WARLORD", bound.map((m) => cardMon(m))) };
}

/**
 * Once a week the monsters left standing band together. At dawn only those that survived two nights join;
 * "summon boss" lets the hero call it early from today's board. Up to three, oldest first. Never hides a to-do.
 */
function formBoss(p: Player, ctx: Ctx, summon: boolean): Reply | null {
  bossTidy(p);
  if (p.boss) return null;
  const wk = weekKey(dayKey(ctx.now, p.tz));
  if (p.bossWeek === wk) return null;
  const pool = [...p.monsters].filter((m) => summon || m.grown >= 2).sort((a, b) => a.born.localeCompare(b.born) || a.id - b.id);
  if (pool.length < 2) return null;
  const bound = pool.slice(0, 3);
  p.boss = { ids: bound.map((m) => m.id), heads: bound.length, formed: dayKey(ctx.now, p.tz) };
  p.bossWeek = wk;
  const lead = summon
    ? S(p, "You bang your mug on the table and call them out. The candles gutter. Something tall steps from the cellar dark.\n\n", "你把杯子往桌上一顿，向它们下战书。烛火一暗，一个高大的身影从地窖的黑暗里走了出来。\n\n")
    : S(p, "The monsters you left standing have found a leader. It waits by the cellar door.\n\n", "你没打倒的怪物找到了首领。它守在地窖门口。\n\n");
  return bossReply(p, S(p, "THE WARLORD RISES", "督军现身"), lead);
}

// ---------- things the line sends on its own (only to players who texted first) ----------

/** A trap springs: the reminder text for one monster. */
export function trapMessage(p: Player, r: Reminder, ctx: Ctx): Reply | null {
  if (r.kind === "focus") {
    return { text: `${banner(S(p, "POTION WORE OFF", "药效结束"))}\n${S(p, "25 minutes of focus, done. What did you defeat, Hero?", "25 分钟专注结束。你打倒了什么，英雄？")}\n${p.monsters.length ? boardText(p) : S(p, "Text me what you finished.", "告诉我你完成了什么。")}` };
  }
  const m = p.monsters.find((x) => x.id === r.monsterId);
  if (!m) return null;
  const head = nextHead(m);
  const move = head ? S(p, `First move: ${head}.`, `第一步：${head}。`) : S(p, `One move, then text "${shortName(m)} done".`, `动手做，然后发「${shortName(m)}做完了」。`);
  return {
    text: `${banner(S(p, "TRAP SPRUNG", "陷阱触发"))}\n${clk(p, ctx.now)}${S(p, `. The ${m.name} stirs!`, `，${mn(p, m)}醒了！`)}\n${row(p, m)}\n${move}`,
    card: card(p, "reminder", "TRAP SPRUNG", [cardMon(m)]),
  };
}

/** Morning report at 8:00 their time: overnight growth plus the day's board. */
export function morningReport(prev: Player, ctx: Ctx): { player: Player; reply: Reply } | null {
  const p: Player = structuredClone(prev);
  const today = dayKey(ctx.now, p.tz);
  if (p.optedOut || p.lastReport === today || p.monsters.length === 0) return null;
  const w = wall(ctx.now, p.tz);
  if (w.h < 8 || w.h >= 12) return null;
  // what yesterday brought, read before the night is rolled over
  const yWins = p.lastWinDay && p.lastWinDay === p.day && daysBetween(p.day, today) === 1 ? p.winsToday : 0;
  const dawn = rollover(p, ctx);
  p.lastReport = today;
  const rise = formBoss(p, ctx, false);
  bossTidy(p);
  const weakest = [...p.monsters].sort((a, b) => a.level - b.level)[0];
  const yLine = yWins > 0
    ? S(p, `Yesterday ${yWins} fell to you${p.streak > 1 ? ` · ${p.streak}-day streak` : ""}.`, `昨天你打倒了 ${yWins} 只${p.streak > 1 ? ` · 连胜 ${p.streak} 天` : ""}。`)
    : "";
  const todayTraps = (p.reminders ?? []).filter((r) => Date.parse(r.at) > ctx.now.getTime() && dayKey(new Date(r.at), p.tz) === today).length;
  const trapLine = todayTraps ? S(p, `Traps today: ${upcomingTraps(p, ctx).slice(0, todayTraps).join(", ")}.`, `今天的陷阱：${upcomingTraps(p, ctx).slice(0, todayTraps).join("；")}。`) : "";
  const bossBit = rise ? `\n\n${rise.text}` : p.boss ? `\n\n${bossStatus(p)}` : "";
  const text =
    `${banner(S(p, "A NEW DAY", "新的一天"))}\n${S(p, "Good morning, Hero.", "早上好，英雄。")}${yLine ? ` ${yLine}` : ""}${dawn ? `\n${dawn}` : ""}\n\n${boardText(p)}${trapLine ? `\n${trapLine}` : ""}${bossBit}\n\n` +
    S(p, `Easiest win: ${tag(p, weakest)}. Text "${shortName(weakest)} done" when it falls.`, `最容易的一仗：${tag(p, weakest)}。打倒后发「${shortName(weakest)}做完了」。`) +
    (p.full && p.pet && p.pet.wins > 0 ? `\n\n${morning(p.pet, Number(today.slice(-2)), isZh(p))}` : "") +
    (p.full && p.expedition && !p.expedition.done ? `\n${expeditionStatus(p.expedition, isZh(p))}` : "");
  return { player: p, reply: { text, card: card(p, "dawn", "A NEW DAY", p.monsters.map((m) => cardMon(m))) } };
}

// ---------- menus, shop, bag ----------

function findItem(q: string): Item | undefined {
  const n = Number(q);
  if (Number.isInteger(n) && n >= 1) return ITEMS[n - 1];
  const l = q.toLowerCase();
  return ITEMS.find((it) => it.id === l || it.name.toLowerCase().includes(l) || l.includes(it.id) || it.zh.includes(l) || (l.length >= 1 && hasCJK(l) && it.zh.includes(l.slice(0, 2))));
}

function menuPick(p: Player, menu: "main" | "shop" | "bag" | "lang", n: number, replies: Reply[], ctx: Ctx): Outcome {
  if (menu === "lang") {
    if (n === 1 || n === 2) return setLang(p, n === 1 ? "en" : "zh", replies);
    p.menu = "lang";
    replies.push({ text: langText(p) });
    return { player: p, replies, intent: "lang-ask" };
  }
  if (menu === "shop") {
    const it = ITEMS[n - 1];
    if (!it) { p.menu = "shop"; replies.push({ text: shopText(p) }); return { player: p, replies, intent: "shop" }; }
    p.menu = "shop";
    return buy(p, it, replies);
  }
  if (menu === "bag") {
    const have = ITEMS.filter((it) => (p.bag?.[it.id] ?? 0) > 0);
    const it = have[n - 1];
    if (!it) { p.menu = "bag"; replies.push({ text: bagText(p) }); return { player: p, replies, intent: "bag" }; }
    return useItem(p, it, null, replies, ctx);
  }
  const route: Record<number, string> = { 1: "board", 2: "status", 3: "shop", 4: "bag", 5: "traps", 6: "help", 7: "language" };
  const go = route[n];
  if (!go) { p.menu = "main"; replies.push(menuReply(p)); return { player: p, replies, intent: "menu" }; }
  return play(p, p.id, go, ctx);
}

function buy(p: Player, it: Item, replies: Reply[]): Outcome {
  if (gold(p) < it.price) {
    replies.push({ text: S(p, `"${it.name} is ${it.price}g. You have ${gold(p)}g." Defeat a monster for more gold (5g per level).`, `「${it.zh}要 ${it.price}g，你只有 ${gold(p)}g。」打倒怪物能赚金币（每级 5g）。`) });
    return { player: p, replies, intent: "buy-poor" };
  }
  p.gold = gold(p) - it.price;
  p.bag = { ...(p.bag ?? {}), [it.id]: (p.bag?.[it.id] ?? 0) + 1 };
  replies.push({ text: S(p, `"A fine choice." You got ${it.name}. ${gold(p)}g left.\nText "use ${it.id}" when you need it.`, `「好眼光。」你得到了 ${it.zh}。还剩 ${gold(p)}g。\n需要时发「用 ${it.zh.slice(-2)}」。`) });
  return { player: p, replies, intent: "buy" };
}

function useItem(p: Player, it: Item, target: string | null, replies: Reply[], ctx: Ctx): Outcome {
  p.menu = null;
  if ((p.bag?.[it.id] ?? 0) < 1) {
    replies.push({ text: S(p, `No ${it.name} in your bag. It's ${it.price}g in the shop (you have ${gold(p)}g).`, `背包里没有${it.zh}。商店卖 ${it.price}g（你有 ${gold(p)}g）。`) });
    return { player: p, replies, intent: "use-none" };
  }
  const pickTarget = (): Monster | undefined => {
    if (target) { const r = resolve(p, target); return p.monsters.find((m) => m.id === r.ids[0]); }
    return [...p.monsters].sort((a, b) => b.level - a.level)[0];
  };
  const spend = () => { p.bag![it.id] -= 1; };
  if (it.id === "potion") {
    spend();
    const at = new Date(ctx.now.getTime() + 25 * 60_000);
    p.reminders = [...(p.reminders ?? []), { id: p.nextId++, monsterId: null, label: "Focus Potion", at: at.toISOString(), kind: "focus" }];
    replies.push({
      text: S(p,
        `You drink the Focus Potion. ${banner("25:00")}\nPhone face down. One monster only. I'll text you at ${clock(at, p.tz)}.`,
        `你喝下专注药水。${banner("25:00")}\n手机扣过来，只打一只怪。${clockZh(at, p.tz)}我发消息叫你。`,
      ),
      effect: { type: "screen", name: "sparkles" },
    });
    return { player: p, replies, intent: "use-potion" };
  }
  if (it.id === "mirror") {
    spend();
    p.rebirthUntil = new Date(ctx.now.getTime() + 24 * 3600_000).toISOString();
    replies.push({
      text: S(p,
        `The Mirror of Rebirth hums in your hands. Until this time tomorrow, the mirror in your room lets you choose your people again. Text "profile" for the link.`,
        "重生之镜在你手里嗡嗡作响。到明天这个时候之前，你房间里的镜子允许你重新选择种族。发「主页」拿链接。",
      ),
      effect: { type: "screen", name: "sparkles" },
    });
    return { player: p, replies, intent: "use-mirror" };
  }
  if (it.id === "treat") {
    spend();
    replies.push({ text: S(p, `Treat claimed. Close this chat and go get it: a coffee, a walk, a show. Heroes rest too.`, `奖励已领取。关掉聊天去享受吧：一杯咖啡、散个步、看一集剧。英雄也要休息。`), effect: { type: "screen", name: "confetti" } });
    return { player: p, replies, intent: "use-treat" };
  }
  const m = pickTarget();
  if (!m) { replies.push({ text: S(p, `No monster to use the ${it.name} on, Hero.`, `没有怪物可以用${it.zh}。`) }); return { player: p, replies, intent: "use-miss" }; }
  if (it.id === "shield") {
    spend();
    m.shielded = true;
    replies.push({ text: S(p, `You raise the Rest Shield over the ${m.name}. It won't grow tonight. Rest well, Hero.`, `你在${mn(p, m)}面前举起休息之盾，它今晚不会长大。好好休息，英雄。`) });
    return { player: p, replies, intent: "use-shield" };
  }
  // scroll
  if (m.steps?.length && (m.cut ?? 0) < m.steps.length) {
    replies.push({ text: `${S(p, `The ${m.name} is already split.`, `${mn(p, m)}已经拆过了。`)}\n${headsText(p, m)}` });
    return { player: p, replies, intent: "use-scroll-dup" };
  }
  spend();
  m.steps = ctx.stepsFor?.(m.task) ?? templateSteps(m.task, m.kind, hasCJK(m.task) || isZh(p) ? "zh" : "en");
  m.cut = 0;
  replies.push({ text: `${S(p, `The scroll splits the ${m.name}!`, `卷轴把${mn(p, m)}拆开了！`)}\n${headsText(p, m)}` });
  return { player: p, replies, intent: "use-scroll" };
}
