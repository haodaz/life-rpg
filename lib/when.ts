// Reads times like "at 7pm", "7:30", "in 2 hours", "tomorrow at 9am", "tonight" in the player's time zone.

export type When = { at: Date; label: string; rest: string };

/** Offset (ms) of a time zone at a given instant: local wall clock minus UTC. */
function tzOffset(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const wall = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return wall - Math.floor(at.getTime() / 1000) * 1000;
}

/** Wall-clock parts in a time zone. */
export function wall(at: Date, tz: string) {
  const d = new Date(at.getTime() + tzOffset(at, tz));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() };
}

/** The instant when the wall clock in `tz` shows y-m-d h:min. */
export function zoned(y: number, m: number, d: number, h: number, min: number, tz: string): Date {
  const guess = new Date(Date.UTC(y, m, d, h, min));
  const off = tzOffset(guess, tz);
  const at = new Date(guess.getTime() - off);
  const off2 = tzOffset(at, tz); // DST edge
  return off2 === off ? at : new Date(guess.getTime() - off2);
}

export function clock(at: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(at);
}

/** "晚上7:00" style clock for Chinese replies. */
export function clockZh(at: Date, tz: string): string {
  const w = wall(at, tz);
  const part = w.h < 5 ? "凌晨" : w.h < 12 ? "上午" : w.h < 13 ? "中午" : w.h < 18 ? "下午" : "晚上";
  const h12 = w.h % 12 === 0 ? 12 : w.h % 12;
  return `${part}${h12}:${String(w.min).padStart(2, "0")}`;
}

export function whenLabelZh(at: Date, now: Date, tz: string): string {
  const a = wall(at, tz);
  const b = wall(now, tz);
  const days = Math.round((Date.UTC(a.y, a.m, a.d) - Date.UTC(b.y, b.m, b.d)) / 86_400_000);
  const day = days === 0 ? "今天" : days === 1 ? "明天" : "周" + "日一二三四五六"[new Date(Date.UTC(a.y, a.m, a.d)).getUTCDay()];
  return `${day}${clockZh(at, tz)}`;
}

const ZH_NUM: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };
const zhNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : ZH_NUM[s] ?? NaN);

/** Chinese times: "晚上7点", "明天上午9点半", "下午3:30", "2小时后", "半小时后", "今晚". */
function parseWhenZh(text: string, now: Date, tz: string): When | null {
  const rel = text.match(/(\d+|[一二两三四五六七八九十]+|半)\s*(?:个)?\s*(分钟|小时)(?:之|以)?后/);
  if (rel) {
    const n = rel[1] === "半" ? 0.5 : zhNum(rel[1]);
    const mins = rel[2] === "小时" ? n * 60 : n;
    if (!(mins >= 1 && mins <= 60 * 72)) return null;
    const at = new Date(now.getTime() + mins * 60_000);
    return { at, label: whenLabel(at, now, tz), rest: text.replace(rel[0], " ").replace(/\s+/g, " ").trim() };
  }
  const re = /(今天|明天|后天)?\s*(今晚|早上|上午|中午|下午|傍晚|晚上)?\s*(\d{1,2}|十[一二]?|[一二两三四五六七八九十])\s*(?:点|:|：)\s*(半|\d{1,2}(?:分)?)?/;
  const m = text.match(re);
  let fixed: { h: number; min: number } | null = null;
  let dayShift = 0;
  let explicitDay = false;
  let used = "";
  if (m) {
    let h = zhNum(m[3]);
    const min = m[4] === "半" ? 30 : m[4] ? parseInt(m[4], 10) : 0;
    if (Number.isNaN(h) || h > 23 || min > 59) return null;
    const part = m[2];
    if ((part === "下午" || part === "傍晚" || part === "晚上" || part === "今晚") && h < 12) h += 12;
    if (part === "中午" && h < 6) h += 12;
    if (!part && h >= 1 && h < 12 && !m[1]) {
      const nowW = wall(now, tz);
      if (nowW.h > h || (nowW.h === h && nowW.min >= min)) h += 12;
    }
    fixed = { h, min };
    if (m[1]) { explicitDay = true; dayShift = m[1] === "明天" ? 1 : m[1] === "后天" ? 2 : 0; }
    used = m[0];
  } else {
    const word = text.match(/(明天)?(今晚|晚上|中午|下午|早上)/);
    if (!word || !/今晚/.test(word[0])) return null; // only "今晚" alone is a time; "晚上" alone is too vague
    fixed = { h: 20, min: 0 };
    used = word[0];
  }
  const w = wall(now, tz);
  let at = zoned(w.y, w.m, w.d + dayShift, fixed.h, fixed.min, tz);
  if (!explicitDay && at.getTime() <= now.getTime()) at = zoned(w.y, w.m, w.d + 1, fixed.h, fixed.min, tz);
  if (at.getTime() <= now.getTime()) return null;
  const rest = text.replace(used, " ").replace(/^(提醒我|叫我)|(提醒我|叫我)/g, " ").replace(/^\s*[去要]\s*/, "").replace(/\s+/g, " ").trim();
  return { at, label: whenLabel(at, now, tz), rest };
}

export function whenLabel(at: Date, now: Date, tz: string): string {
  const a = wall(at, tz);
  const b = wall(now, tz);
  const days = Math.round((Date.UTC(a.y, a.m, a.d) - Date.UTC(b.y, b.m, b.d)) / 86_400_000);
  const day = days === 0 ? "today" : days === 1 ? "tomorrow" : new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long" }).format(at);
  return `${clock(at, tz)} ${day}`;
}

const TIME = /\b(?:at\s+|@\s*|by\s+|around\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?=\s|$|[,.!])/i;

/** Find a time in the text. Returns null if there is none. `rest` is the text with the time removed. */
export function parseWhen(text: string, now: Date, tz: string): When | null {
  if (/[\u3400-\u9fff]/.test(text)) {
    const zh = parseWhenZh(text, now, tz);
    if (zh) return zh;
  }
  let s = " " + text + " ";
  let dayShift = 0;
  let fixed: { h: number; min: number } | null = null;
  let explicitDay = false;

  const rel = s.match(/\bin\s+(\d+|an?|half an)\s*(minutes?|mins?|hours?|hrs?|h)\b/i);
  if (rel) {
    const n = /half/i.test(rel[1]) ? 30 : /^an?$/i.test(rel[1]) ? 1 : Number(rel[1]);
    const mins = /^h/i.test(rel[2]) ? (/half/i.test(rel[1]) ? 30 : n * 60) : n;
    if (mins < 1 || mins > 60 * 72) return null;
    const at = new Date(now.getTime() + mins * 60_000);
    const rest = s.replace(rel[0], " ").replace(/\s+/g, " ").trim();
    return { at, label: whenLabel(at, now, tz), rest };
  }

  if (/\btomorrow\b/i.test(s)) { dayShift = 1; explicitDay = true; s = s.replace(/\btomorrow\b/i, " "); }
  else if (/\btoday\b/i.test(s)) { explicitDay = true; s = s.replace(/\btoday\b/i, " "); }

  const words: [RegExp, number][] = [[/\btonight\b/i, 20], [/\bthis evening\b/i, 19], [/\bthis afternoon\b/i, 15], [/\bthis morning\b/i, 9], [/\bnoon\b/i, 12], [/\bmidnight\b/i, 23]];
  for (const [re, h] of words) {
    if (re.test(s)) { fixed = { h, min: h === 23 ? 59 : 0 }; s = s.replace(re, " "); break; }
  }

  const t = s.match(TIME);
  // A bare number only counts as a time with "at"/"@" or am/pm or a colon, so "call 2 people" is safe.
  if (t && (t[3] || t[2] || /^\s*(at|@|by|around)/i.test(t[0]))) {
    let h = Number(t[1]);
    const min = t[2] ? Number(t[2]) : 0;
    const ap = t[3]?.toLowerCase().replace(/\./g, "");
    if (h > 23 || min > 59 || (ap && (h < 1 || h > 12))) return null;
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    if (!ap && h >= 1 && h <= 12 && !t[2]?.length && fixed === null) {
      // "at 7": the next 7 o'clock that hasn't passed, morning or evening.
      const nowW = wall(now, tz);
      if (!explicitDay && h < 12 && (nowW.h > h || (nowW.h === h && nowW.min >= min))) h += 12;
    }
    fixed = { h, min };
    s = s.replace(t[0], " ");
  }

  if (!fixed) return null;
  const w = wall(now, tz);
  let at = zoned(w.y, w.m, w.d + dayShift, fixed.h, fixed.min, tz);
  if (!explicitDay && at.getTime() <= now.getTime()) at = zoned(w.y, w.m, w.d + 1, fixed.h, fixed.min, tz);
  if (at.getTime() <= now.getTime()) return null;
  const rest = s.replace(/\b(remind me( to)?|ping me( to)?|wake me( for)?)\b/i, " ").replace(/\s+/g, " ").trim();
  return { at, label: whenLabel(at, now, tz), rest };
}
