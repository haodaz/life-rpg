// Turns a real to-do into a monster. Keyword table first (English words, Chinese substrings), a "Shade" for anything else.

export type Kind =
  | "golem" | "hydra" | "spirit" | "banshee" | "wraith" | "kraken" | "elemental"
  | "goblin" | "troll" | "lich" | "dragon" | "basilisk" | "ogre" | "imp" | "slime"
  | "swarm" | "mandrake" | "wyrm" | "mimic" | "owl" | "shade";

type Entry = { keys: string[]; zhKeys: string[]; name: string; zh: string; emoji: string; kind: Kind; level: number };

// Order matters: the first entry with a matching key wins.
export const BESTIARY: Entry[] = [
  { keys: ["tax", "taxes", "irs"], zhKeys: ["税"], name: "Tax Hydra", zh: "报税九头蛇", emoji: "📄", kind: "hydra", level: 5 },
  { keys: ["mom", "dad", "grandma", "grandpa", "family", "parents", "sister", "brother", "friend"], zhKeys: ["妈", "爸", "奶奶", "爷爷", "外婆", "外公", "姥姥", "家人", "父母", "姐", "哥", "弟", "妹", "朋友"], name: "Spirit of Missing", zh: "思念之灵", emoji: "📞", kind: "spirit", level: 1 },
  { keys: ["laundry", "wash", "clothes", "fold", "ironing"], zhKeys: ["洗衣", "衣服", "叠衣", "熨"], name: "Laundry Golem", zh: "洗衣魔像", emoji: "🧺", kind: "golem", level: 2 },
  { keys: ["form", "forms", "paperwork", "application", "apply", "visa", "passport", "insurance"], zhKeys: ["表格", "填表", "申请", "签证", "护照", "保险", "文件"], name: "Paperwork Hydra", zh: "文书九头蛇", emoji: "🗂️", kind: "hydra", level: 3 },
  { keys: ["report", "deck", "slides", "presentation", "essay", "draft", "proposal", "thesis", "deadline"], zhKeys: ["报告", "汇报", "幻灯片", "ppt", "论文", "稿", "提案", "方案", "截止"], name: "Deadline Dragon", zh: "截止日巨龙", emoji: "🐉", kind: "dragon", level: 4 },
  { keys: ["move", "moving", "pack", "packing", "unpack", "boxes"], zhKeys: ["搬家", "打包", "箱子"], name: "Box Mimic", zh: "纸箱宝箱怪", emoji: "📦", kind: "mimic", level: 4 },
  { keys: ["bill", "bills", "pay", "rent", "invoice", "bank", "budget"], zhKeys: ["账单", "付款", "交费", "缴费", "房租", "银行", "预算", "发票"], name: "Bill Basilisk", zh: "账单蛇怪", emoji: "💸", kind: "basilisk", level: 3 },
  { keys: ["code", "bug", "bugs", "deploy", "ship", "pr", "refactor", "debug"], zhKeys: ["代码", "写码", "部署", "上线", "修bug", "调试"], name: "Bug Swarm", zh: "臭虫虫群", emoji: "🐛", kind: "swarm", level: 3 },
  { keys: ["study", "homework", "read", "reading", "learn", "exam", "course", "book"], zhKeys: ["学习", "作业", "看书", "读书", "考试", "课程", "复习", "背单词"], name: "Tome Lich", zh: "书卷巫妖", emoji: "📚", kind: "lich", level: 3 },
  { keys: ["gym", "workout", "run", "exercise", "yoga", "walk", "stretch", "swim", "bike"], zhKeys: ["健身", "锻炼", "跑步", "运动", "瑜伽", "散步", "游泳", "拉伸"], name: "Couch Troll", zh: "沙发巨魔", emoji: "🛋️", kind: "troll", level: 3 },
  { keys: ["car", "oil", "registration", "tires", "mechanic"], zhKeys: ["修车", "保养", "洗车", "轮胎"], name: "Rust Wyrm", zh: "锈蚀飞龙", emoji: "🚗", kind: "wyrm", level: 3 },
  { keys: ["email", "emails", "inbox", "reply", "respond", "message", "messages", "dm"], zhKeys: ["邮件", "回复", "回消息", "消息", "微信"], name: "Inbox Wraith", zh: "邮箱怨灵", emoji: "📧", kind: "wraith", level: 2 },
  { keys: ["dish", "dishes", "dishwasher"], zhKeys: ["洗碗", "碗"], name: "Dish Kraken", zh: "碗碟海妖", emoji: "🍽️", kind: "kraken", level: 2 },
  { keys: ["clean", "tidy", "vacuum", "mop", "dust", "declutter", "bathroom"], zhKeys: ["打扫", "收拾", "整理", "吸尘", "拖地", "卫生"], name: "Dust Elemental", zh: "灰尘元素", emoji: "🧹", kind: "elemental", level: 2 },
  { keys: ["doctor", "dentist", "appointment", "pharmacy", "vet", "checkup", "book"], zhKeys: ["医生", "牙医", "预约", "看病", "体检", "拿药", "挂号"], name: "Appointment Ogre", zh: "预约食人魔", emoji: "🗓️", kind: "ogre", level: 2 },
  { keys: ["call", "phone", "ring", "voicemail"], zhKeys: ["电话"], name: "Ringing Banshee", zh: "铃声女妖", emoji: "☎️", kind: "banshee", level: 2 },
  { keys: ["groceries", "grocery", "shopping", "buy", "store", "errand", "errands"], zhKeys: ["买菜", "超市", "购物", "采购", "买"], name: "Grocery Goblin", zh: "采购哥布林", emoji: "🛒", kind: "goblin", level: 1 },
  { keys: ["cook", "dinner", "lunch", "breakfast", "meal", "bake", "prep"], zhKeys: ["做饭", "晚饭", "午饭", "早饭", "烤", "备菜"], name: "Hunger Imp", zh: "饥饿小鬼", emoji: "🍳", kind: "imp", level: 1 },
  { keys: ["trash", "garbage", "recycling", "compost"], zhKeys: ["垃圾"], name: "Trash Slime", zh: "垃圾史莱姆", emoji: "🗑️", kind: "slime", level: 1 },
  { keys: ["plant", "plants", "water", "garden"], zhKeys: ["浇花", "浇水", "植物", "花园"], name: "Thirsty Mandrake", zh: "口渴曼德拉草", emoji: "🌱", kind: "mandrake", level: 1 },
  { keys: ["sleep", "bed", "bedtime", "nap"], zhKeys: ["睡觉", "早睡", "午睡"], name: "Night Owl", zh: "夜猫头鹰", emoji: "🦉", kind: "owl", level: 1 },
];

const HEAVY = ["all", "entire", "whole", "finish", "finally", "big", "huge", "overdue"];
const LIGHT = ["quick", "quickly", "just", "small", "tiny"];
const HEAVY_ZH = ["全部", "所有", "终于", "拖了", "一大堆"];
const LIGHT_ZH = ["一下", "顺便", "简单"];

export const hasCJK = (s: string) => /[㐀-鿿]/.test(s);

export function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Crude stem so "dishes" ~ "dish", "calling" ~ "call". */
export function stem(w: string): string {
  return w.replace(/(ing|es|s)$/u, "") || w;
}

function titleCase(s: string): string {
  return s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

export type Spawn = { name: string; zh: string; emoji: string; kind: Kind; level: number };

export function spawnFor(task: string): Spawn {
  const ws = words(task);
  const low = task.toLowerCase();
  const stems = new Set(ws.map(stem));
  const entry = BESTIARY.find((e) => e.keys.some((k) => ws.includes(k) || stems.has(stem(k))) || e.zhKeys.some((k) => low.includes(k)));
  let level = entry ? entry.level : 2;
  if (ws.some((w) => HEAVY.includes(w)) || HEAVY_ZH.some((w) => task.includes(w))) level += 1;
  if (ws.some((w) => LIGHT.includes(w)) || LIGHT_ZH.some((w) => task.includes(w))) level -= 1;
  if (ws.length >= 7) level += 1;
  level = Math.max(1, Math.min(5, level));
  if (entry) return { name: entry.name, zh: entry.zh, emoji: entry.emoji, kind: entry.kind, level };
  const short = task.trim().replace(/\s+/g, " ").slice(0, 24).trim();
  return { name: `Shade of ${titleCase(short)}`, zh: `${short.slice(0, 12)}之影`, emoji: "👾", kind: "shade", level };
}

const ORDINAL = ["", "", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

/** One line describing how a monster grew overnight. `grown` = nights survived so far (1 = first). */
export function growthLine(name: string, kind: Kind, level: number, grown: number): string {
  const lv = `(Lv${level})`;
  switch (kind) {
    case "hydra": return ORDINAL[grown + 1] ? `the ${name} grew a ${ORDINAL[grown + 1]} head ${lv}` : `the ${name} grew another head ${lv}`;
    case "golem": return `the ${name} grew a coat of moss ${lv}`;
    case "wraith": return `the ${name} got louder ${lv}`;
    case "kraken": return `the ${name} grew another tentacle ${lv}`;
    case "troll": return `the ${name} sank deeper into the cushions ${lv}`;
    case "dragon": return `the ${name} sharpened its claws ${lv}`;
    case "spirit": return `the ${name} grew a little sadder ${lv}`;
    case "goblin": return `the ${name} called its cousins ${lv}`;
    case "slime": return `the ${name} started to smell ${lv}`;
    case "swarm": return `the ${name} multiplied ${lv}`;
    case "mimic": return `the ${name} swallowed another box ${lv}`;
    default: return `the ${name} grew stronger ${lv}`;
  }
}

export function growthLineZh(name: string, kind: Kind, level: number): string {
  const lv = `（Lv${level}）`;
  switch (kind) {
    case "hydra": return `${name}又长出一个头${lv}`;
    case "golem": return `${name}身上长了一层青苔${lv}`;
    case "wraith": return `${name}叫得更大声了${lv}`;
    case "kraken": return `${name}又多了一条触手${lv}`;
    case "troll": return `${name}在沙发里陷得更深了${lv}`;
    case "dragon": return `${name}磨利了爪子${lv}`;
    case "spirit": return `${name}又难过了一点${lv}`;
    case "goblin": return `${name}叫来了它的表亲${lv}`;
    case "slime": return `${name}开始发臭了${lv}`;
    case "swarm": return `${name}又繁殖了一批${lv}`;
    case "mimic": return `${name}又吞下一个箱子${lv}`;
    default: return `${name}变强了${lv}`;
  }
}
