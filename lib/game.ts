// One turn end to end: load the hero, fetch model steps if needed, play, save, mirror.
// Shared by the Linq webhook and /api/brain. Also the clock that springs traps and sends morning reports.
import { randomBytes } from "node:crypto";
import { COUNSEL_LINE, RANK_LINE, dayKey, title as titleOf, xpIntoLevel as xpInto } from "./engine";
import { epithet, weekKey, type BoardRow } from "./hearthboard";
import { RACES } from "./heroes";
import { crisisReply, isCrisis, keeperCounsel } from "./counsel";
import { CALENDAR_URL, PROFILE_URL, morningReport, play, ruleIntent, splitTodos, todoPreview, trapMessage, type Outcome, type Player, type Reply } from "./engine";
import { understand } from "./understand";
import { parseWhen } from "./when";
import { spawnFor } from "./bestiary";
import { modelSteps } from "./steps";
import { addTurn, getStore } from "./store";
import { redact } from "./privacy";

export type TurnResult = Outcome & { ms: number; isNewPlayer: boolean; firstToday: boolean; model: boolean };

/** The public site URL, for links sent over iMessage. */
export function siteUrl(): string {
  const u = process.env.PUBLIC_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return u.replace(/\/$/, "");
}

/** The hero behind a private hero-page token, or null. */
export async function heroByToken(token: string): Promise<Player | null> {
  if (!/^[A-Za-z0-9_-]{16}$/.test(token)) return null;
  const store = getStore();
  const playerKey = await store.get<string>(`hero:${token}`);
  if (!playerKey) return null;
  const p = await store.get<Player>(`player:${playerKey}`);
  return p && p.web === token ? p : null;
}

const ROSTER = "roster"; // players reachable by iMessage: { [playerKey]: chatId }

/**
 * The Hearth Board: real iMessage heroes ranked by Hearthlight earned this week, under epithets (never names).
 * Returns the top rows and, when asked, where one hero stands.
 */
export async function hearthBoard(now = new Date(), you?: string, top = 10): Promise<{ week: string; rows: BoardRow[]; yours: { place: number; of: number; row: BoardRow } | null }> {
  const store = getStore();
  const roster = (await store.get<Record<string, string>>(ROSTER)) ?? {};
  const keys = Object.keys(roster);
  const players = await Promise.all(keys.map((k) => store.get<Player>(`player:${k}`)));
  const week = weekKey(dayKey(now, "America/New_York"));
  const all = keys.map((k, i) => ({ k, p: players[i] })).filter((x): x is { k: string; p: Player } => !!x.p && !x.p.optedOut)
    .map(({ k, p }) => {
      const { level } = xpInto(p.xp);
      const race = RACES.find((r) => r.id === p.style?.race)?.name ?? "Human";
      const row: BoardRow = { epithet: epithet(k), level, title: titleOf(level), race, weekXp: p.week?.key === weekKey(dayKey(now, p.tz)) ? p.week.xp : 0, streak: p.streak };
      return { k, row };
    })
    .filter((x) => x.row.weekXp > 0 || x.k === you)
    .sort((a, b) => b.row.weekXp - a.row.weekXp || b.row.streak - a.row.streak);
  const at = you ? all.findIndex((x) => x.k === you) : -1;
  return {
    week,
    rows: all.slice(0, top).map((x) => ({ ...x.row, you: x.k === you || undefined })),
    yours: at >= 0 ? { place: at + 1, of: all.length, row: all[at].row } : null,
  };
}

export async function takeTurn(opts: { playerKey: string; text: string; mirror: string | null; chatId?: string; now?: Date; tz?: string }): Promise<TurnResult> {
  const t0 = Date.now();
  const store = getStore();
  const key = `player:${opts.playerKey}`;
  const prev = await store.get<Player>(key);
  const now = opts.now ?? new Date();

  // When the rules would read the message as new to-dos or a question, let the model say what it means
  // (free-form lists, any language, questions that must not become monsters). Falls back to the rules.
  const rule = ruleIntent(opts.text);
  // A message that sounds like a crisis never becomes a monster or a model's improvisation, for any player.
  const crisis = isCrisis(opts.text) && rule !== "counsel";
  const asked = crisis
    ? { intent: { t: "question" as const, text: "" }, answer: crisisReply(prev?.lang === "zh" || /[\u3400-\u9fff]/.test(opts.text)) }
    : rule === "todos" || rule === "question" ? await understand(opts.text, prev) : null;
  // A plain list ("water plants, tax form, call grandma") is always to-dos: if the model chats back instead, the rules win.
  const got = !crisis && asked?.intent.t === "question" && isPlainList(opts.text) ? null : asked;

  // Big new monsters get model-written steps, fetched in parallel, capped at a few seconds.
  const steps = new Map<string, string[]>();
  const items = got ? (got.intent.t === "todos" ? splitTodos(got.intent.text) : []) : todoPreview(opts.text);
  const heavy = items.map((t) => parseWhen(t, now, prev?.tz ?? "America/New_York")?.rest || t).filter((t) => spawnFor(t).level >= 3).slice(0, 3);
  if (heavy.length) {
    const res = await Promise.all(heavy.map((t) => modelSteps(t, 4500, prev?.lang)));
    heavy.forEach((t, i) => res[i] && steps.set(t, res[i]!));
  }

  const outcome = play(prev, opts.playerKey, opts.text, {
    now, rng: Math.random, stepsFor: (t) => steps.get(t), intent: got?.intent, answer: got?.answer, tz: opts.tz,
    unlockWord: process.env.UNLOCK_WORD || undefined, // shown on the Stripe receipt; unset means nothing unlocks
  });
  if (opts.chatId) outcome.player.chatId = opts.chatId;
  if (outcome.intent === "profile" || outcome.intent === "calendar") {
    // Mint (or re-mint) the private hero-page token; the old one stops resolving.
    if (prev?.web && prev.web !== outcome.player.web) await store.set(`hero:${prev.web}`, null);
    if (!outcome.player.web) outcome.player.web = randomBytes(12).toString("base64url");
    await store.set(`hero:${outcome.player.web}`, opts.playerKey);
    const url = `${siteUrl()}/?h=${outcome.player.web}`; // opens the world in the hero's own room
    const cal = `${siteUrl().replace(/^https?:/, "webcal:")}/api/calendar/${outcome.player.web}.ics`; // phones subscribe to webcal://
    for (const r of outcome.replies) r.text = r.text.split(PROFILE_URL).join(url).split(CALENDAR_URL).join(cal);
  }
  if (outcome.intent === "counsel") {
    const zh = outcome.player.lang === "zh" || /[\u3400-\u9fff]/.test(opts.text);
    // "talk I'm stuck" drops the word "talk"; a worry the model recognised is the whole message
    const said = got === null ? opts.text.replace(/^\s*\S+[\s,:：，]+/, "") : opts.text;
    const body = isCrisis(said) ? crisisReply(zh) : ((await keeperCounsel(said, outcome.player)) ?? (zh
      ? "守炉人往你杯里添了热茶。「先坐一会儿。等你准备好了，挑任务板上最小的那件，只做两分钟就好。」"
      : "The Keeper tops up your tea. \"Sit a while. When you're ready, pick the smallest thing on your board and give it two minutes. That's all.\""));
    for (const r of outcome.replies) r.text = r.text.split(COUNSEL_LINE).join(body);
  }
  if (outcome.intent === "rank") {
    const zh = outcome.player.lang === "zh";
    const b = await hearthBoard(now, opts.playerKey, 3);
    const me = epithet(opts.playerKey, zh);
    const mine = outcome.player.week?.key === weekKey(dayKey(now, outcome.player.tz)) ? outcome.player.week.xp : 0;
    const lines = b.rows.map((row, i) => `${i + 1}. ${row.you ? (zh ? `你（${me}）` : `You (${row.epithet})`) : row.epithet} · ${row.weekXp} XP`);
    const place = b.yours && mine > 0 ? (zh ? `你本周排第 ${b.yours.place}（共 ${b.yours.of} 位英雄），${mine} XP。` : `You are #${b.yours.place} of ${b.yours.of} heroes this week with ${mine} XP.`) : (zh ? "这周你还没送回炉光。打赢一只怪就上榜。" : "No Hearthlight from you yet this week. One real win puts you on the board.");
    const body = `${place}${lines.length ? `\n\n${lines.join("\n")}` : ""}\n\n${zh ? `榜上你叫「${me}」，从不显示真名。每周一重置。` : `On the board you are ${me}; real names never show. Resets every Monday.`}`;
    for (const r of outcome.replies) r.text = r.text.split(RANK_LINE).join(body);
  }
  await store.set(key, outcome.player);
  if (opts.chatId && (!prev || prev.chatId !== opts.chatId)) {
    const roster = (await store.get<Record<string, string>>(ROSTER)) ?? {};
    roster[opts.playerKey] = opts.chatId;
    await store.set(ROSTER, roster);
  }
  const ms = Date.now() - t0;
  if (opts.mirror) {
    // Hero names can be real names: keep them off the public mirror.
    const name = outcome.player.name;
    const hide = (s: string) => (name ? s.split(name).join("▢") : s);
    const shown = outcome.replies.map((r) => ({ ...r, text: hide(r.text) }));
    await mirror(opts.mirror, opts.playerKey, outcome.intent === "name" ? "name ▢" : hide(opts.text), shown, ms, outcome.intent, now);
  }
  return { ...outcome, ms, isNewPlayer: !prev, firstToday: !prev || prev.day !== outcome.player.day, model: !!got };
}

async function mirror(list: string, playerKey: string, text: string, replies: Reply[], ms: number, intent: string, now: Date) {
  await addTurn(
    { at: now.toISOString(), player: playerKey.slice(0, 8), in: redact(text).slice(0, 200), out: replies.map((r) => redact(r.text)), ms, intent },
    list,
  );
}

/**
 * The clock. Springs due traps and sends 8am reports, only to players who texted us first
 * and have not opted out. `send` does the actual delivery so this stays testable.
 */
export async function tick(send: (chatId: string, r: Reply) => Promise<boolean>, now = new Date()) {
  const store = getStore();
  const roster = (await store.get<Record<string, string>>(ROSTER)) ?? {};
  const sent: string[] = [];
  for (const [playerKey, chatId] of Object.entries(roster)) {
    const key = `player:${playerKey}`;
    let p = await store.get<Player>(key);
    if (!p || p.optedOut) continue;
    const ctx = { now, rng: Math.random };
    const due = (p.reminders ?? []).filter((r) => Date.parse(r.at) <= now.getTime());
    let changed = false;
    for (const r of due) {
      const reply = trapMessage(p, r, ctx);
      // Drop the trap whether or not it sends; a trap 2 hours late is worse than none.
      p.reminders = (p.reminders ?? []).filter((x) => x.id !== r.id);
      changed = true;
      if (reply && now.getTime() - Date.parse(r.at) < 2 * 3600_000 && (await send(chatId, reply))) {
        sent.push(`trap:${playerKey.slice(0, 8)}`);
        await mirror("turns", playerKey, "(trap)", [reply], 0, "trap", now);
      }
    }
    // Morning reports only for heroes active in the last 3 days, so the line never nags a quiet player.
    const active = p.lastSeen && now.getTime() - Date.parse(p.lastSeen) < 3 * 86_400_000;
    const report = active ? morningReport(p, ctx) : null;
    if (report) {
      p = report.player;
      changed = true;
      if (await send(chatId, report.reply)) {
        sent.push(`dawn:${playerKey.slice(0, 8)}`);
        await mirror("turns", playerKey, "(morning)", [report.reply], 0, "dawn", now);
      }
    }
    if (changed) await store.set(key, p);
  }
  return sent;
}

/** Two to eight short comma-separated items with no question in sight. */
export function isPlainList(text: string): boolean {
  if (/[?？]/.test(text)) return false;
  const parts = text.split(/[,，、;；]/).map((x) => x.trim()).filter(Boolean);
  return parts.length >= 2 && parts.length <= 8 && parts.every((x) => x.split(/\s+/).length <= 6 && x.length <= 40);
}
