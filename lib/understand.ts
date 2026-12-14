// The model reads messages the rules are unsure about (free-form to-dos, questions, any language)
// and says what the player meant. The engine then plays that move. Rules stay the fallback.
import type { Lang, Parsed, Player } from "./engine";
import { llm } from "./llm";

const SYSTEM = `You read one text message sent to "Life RPG", an iMessage game where a player's real to-dos become monsters.
Decide what the player means and reply with ONLY one JSON object, no prose:
- New tasks to add: {"type":"todos","items":["...", "..."]}. One short item per task, in the player's words and language. Keep any time with its task ("laundry at 7pm", "晚上7点洗衣服"). Drop filler like "I need to".
- They finished a task: {"type":"done","target":"<task words or board number>"}
- They did one step of a task: {"type":"hit","target":"..."}
- They are putting a task off: {"type":"skip","target":"..."}
- A game command: {"type":"command","command":"menu|status|shop|bag|traps|help|lang_zh|lang_en|lang_ask"}  (asking to change or pick the language is lang_ask, or lang_zh / lang_en when they name one)
- They tell you about a worry, a trouble, stress, sadness or something weighing on them in their life (not a task to add, not a question about the game): {"type":"worry"}
- Anything else (a question, small talk): {"type":"question","answer":"..."} where answer is 1-2 short sentences in the voice of the Keeper of the Sleeping Dragon, a warm innkeeper in a fantasy tavern who calls the player "Hero" (in Chinese "英雄") (never say you are an AI, a bot or a game), written in the answer language given. No emoji. You cannot see weather, news, calendars or the internet: say so in one plain clause and never guess, hint at or describe them (no "the sky looks clear"). Never invent game features. Then steer back to the game with one concrete move, in the answer language too (English: "Tell me what you need to do today." Chinese: 「告诉我你今天要做什么。」).
Never treat a question as a task.
Game features, for answering questions: to-dos become monsters with levels; big ones split into 3 steps ("hit tax" cuts one); "laundry at 7pm" sets a reminder trap; "laundry done" defeats it for XP and gold; a shop with a 25-minute focus timer, a step-splitting scroll, a rest shield and a real-life treat; a morning report at 8am; your own room on the web with trophies of every kind you defeated ("profile"); the Ember Trials on the web, a roguelike fought with the attributes real wins earn; English and Chinese ("中文" / "English").`;

export type Understood = { intent: Parsed; answer?: string } | null;

export async function understand(text: string, p: Player | null, timeoutMs = 3500): Promise<Understood> {
  const { base, key, model } = llm();
  if (!base || !key || !model) return null;
  const lang: Lang = p?.lang ?? "en";
  const board = (p?.monsters ?? []).map((m, i) => `${i + 1}. ${m.task}`).join("; ") || "(empty)";
  try {
    const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 200,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Board: ${board}\nAnswer language: ${/[\u3400-\u9fff]/.test(text) || (lang === "zh" && !/[a-z]{3}/i.test(text)) ? "Simplified Chinese" : "English"}\nMessage: ${text}` },
        ],
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const out: string = j.choices?.[0]?.message?.content ?? "";
    const o = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
    return toIntent(o);
  } catch {
    return null;
  }
}

const COMMANDS: Record<string, Parsed> = {
  menu: { t: "menu" }, status: { t: "status" }, shop: { t: "shop" }, bag: { t: "bag" }, traps: { t: "traps" }, help: { t: "help" },
  lang_zh: { t: "lang", to: "zh" }, lang_en: { t: "lang", to: "en" }, lang_ask: { t: "lang", to: null },
};

export function toIntent(o: { type?: string; items?: unknown; target?: unknown; command?: unknown; answer?: unknown }): Understood {
  switch (o?.type) {
    case "todos": {
      const items = Array.isArray(o.items) ? o.items.map((x) => String(x).trim()).filter(Boolean).slice(0, 8) : [];
      return items.length ? { intent: { t: "todos", text: items.join("\n") } } : null;
    }
    case "done":
    case "hit":
    case "skip": {
      const target = typeof o.target === "string" && o.target.trim() ? o.target.trim() : null;
      return { intent: { t: "act", action: o.type, target } };
    }
    case "command": {
      const c = COMMANDS[String(o.command)];
      return c ? { intent: c } : null;
    }
    case "worry":
      return { intent: { t: "counsel", text: "" } };
    case "question": {
      const answer = typeof o.answer === "string" ? noWeather(o.answer.trim().slice(0, 300)) : "";
      return { intent: { t: "question", text: "" }, answer: answer || undefined };
    }
    default:
      return null;
  }
}

/** The model likes to add scenery ("the sky looks clear") right after saying it cannot see the weather. Keep the
 * first sentence, drop any later one about sky, weather or moon, so the line never pretends to know. */
export function noWeather(answer: string): string {
  const parts = answer.match(/[^.!?。！？]+[.!?。！？]*/g) ?? [answer];
  const sky = /\b(sky|skies|weather|rain|sun(ny|shine)?|cloud|moon|snow|storm)\b|天气|天空|月光|月亮|下雨|晴|阴天|阳光|下雪/i;
  return parts.filter((p, i) => i === 0 || !sky.test(p)).join("").trim();
}
