// The Hearth Board: who sent the most Hearthlight home this week. Heroes appear under an epithet made from their
// hashed id, never their chosen name (names can be real ones), so the board is public without being personal.

const ADJ = ["Quiet", "Brave", "Steady", "Bright", "Patient", "Bold", "Gentle", "Restless", "Kind", "Stubborn", "Swift", "Warm", "Lucky", "Wandering", "Clever", "Tireless"];
const NOUN = ["Ember", "Lantern", "Kettle", "Compass", "Acorn", "Anvil", "Feather", "Hearth", "Candle", "Pebble", "Banner", "Willow", "Spark", "Key", "Bell", "Lark"];
const ADJ_ZH = ["安静的", "勇敢的", "沉稳的", "明亮的", "耐心的", "大胆的", "温柔的", "闲不住的", "善良的", "倔强的", "敏捷的", "温暖的", "幸运的", "漫游的", "机灵的", "不知疲倦的"];
const NOUN_ZH = ["余烬", "提灯", "水壶", "罗盘", "橡果", "铁砧", "羽毛", "炉火", "蜡烛", "石子", "旗帜", "柳枝", "火花", "钥匙", "铃铛", "云雀"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** "the Quiet Ember" (or 安静的余烬): stable for a player, unrelated to anything they typed. */
export function epithet(playerKey: string, zh = false): string {
  const h = hash(playerKey);
  const a = h % 16, n = (h >>> 4) % 16;
  return zh ? `${ADJ_ZH[a]}${NOUN_ZH[n]}` : `the ${ADJ[a]} ${NOUN[n]}`;
}

/** ISO week of a day key ("2026-12-13" → "2026-W50"), so the board resets each Monday. */
export function weekKey(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
  t.setUTCDate(t.getUTCDate() - dow + 3); // the Thursday of this week decides its year
  const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((t.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export type BoardRow = { epithet: string; level: number; title: string; race: string; weekXp: number; streak: number; you?: boolean };
