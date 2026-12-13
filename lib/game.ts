// One turn end to end: load the hero, fetch model steps if needed, play, save, mirror.
// Shared by the Linq webhook and /api/brain. Also the clock that springs traps and sends morning reports.
import { randomBytes } from "node:crypto";
import { PROFILE_URL, morningReport, play, ruleIntent, splitTodos, todoPreview, trapMessage, type Outcome, type Player, type Reply } from "./engine";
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

export async function takeTurn(opts: { playerKey: string; text: string; mirror: string | null; chatId?: string; now?: Date; tz?: string }): Promise<TurnResult> {
  const t0 = Date.now();
  const store = getStore();
  const key = `player:${opts.playerKey}`;
  const prev = await store.get<Player>(key);
  const now = opts.now ?? new Date();

  // When the rules would read the message as new to-dos or a question, let the model say what it means
  // (free-form lists, any language, questions that must not become monsters). Falls back to the rules.
  const rule = ruleIntent(opts.text);
  const got = rule === "todos" || rule === "question" ? await understand(opts.text, prev) : null;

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
  if (outcome.intent === "profile") {
    // Mint (or re-mint) the private hero-page token; the old one stops resolving.
    if (prev?.web && prev.web !== outcome.player.web) await store.set(`hero:${prev.web}`, null);
    if (!outcome.player.web) outcome.player.web = randomBytes(12).toString("base64url");
    await store.set(`hero:${outcome.player.web}`, opts.playerKey);
    const url = `${siteUrl()}/?h=${outcome.player.web}`; // opens the world in the hero's own room
    for (const r of outcome.replies) r.text = r.text.split(PROFILE_URL).join(url);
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
