// The Keeper's counsel (Hearthkeeper Pass): a few warm lines when a hero is tired, stuck or low, aware of what is on
// their board, ending with one tiny next step. Encouragement, not therapy: a message that sounds like a crisis
// gets a fixed, careful reply pointing to real people, never a model's improvisation.
import type { Player } from "./engine";

const CRISIS = /\b(kill myself|killing myself|suicid\w*|end my life|want to die|don'?t want to (be alive|live)|self[- ]?harm|hurt myself|cut myself)\b|自杀|不想活|想死|轻生|伤害自己|割腕|活不下去/i;

export function isCrisis(text: string): boolean {
  return CRISIS.test(text);
}

export function crisisReply(zh: boolean): string {
  return zh
    ? "守炉人放下手里的东西，认真看着你。「谢谢你愿意说出来。这件事比任何任务都重要，请现在就去找一个真实的人：信任的朋友、家人，或者当地的心理援助热线。如果你有危险，请立刻拨打当地急救电话。」\n\n任务都可以等。你最重要。"
    : "The Keeper sets everything down and looks at you. \"Thank you for telling me. This matters more than any quest. Please reach a real person now: someone you trust, or a crisis line (in the US, call or text 988). If you are in danger, call your local emergency number.\"\n\nThe quests can wait. You matter most.";
}

const SYSTEM =
  "You are the Keeper of the Sleeping Dragon, a warm innkeeper in a cozy fantasy tavern, talking to a player you call Hero (in Chinese 英雄). " +
  "The player turns real-life to-dos into monsters in a game. They have come to you tired, stuck, anxious or low. " +
  "Reply in 2 to 4 short sentences: first show you heard the feeling in plain words, then offer one small, concrete next step, ideally the easiest thing on their board, " +
  "small enough to start in two minutes. You may mention the fire, tea or the tavern once. Never claim to be a therapist, never diagnose, never give medical advice, " +
  "never say you are an AI. No emoji. No lists. Write in the answer language given.";

/** A few warm lines from the Keeper, or null if the model is unavailable (the caller has a fallback). */
export async function keeperCounsel(text: string, p: Player, timeoutMs = 6000): Promise<string | null> {
  const base = process.env.LLM_BASE_URL, key = process.env.LLM_API_KEY, model = process.env.LLM_MODEL;
  if (!base || !key || !model) return null;
  const zh = /[㐀-鿿]/.test(text) || p.lang === "zh";
  const board = p.monsters.slice(0, 6).map((m) => `${m.task} (level ${m.level})`).join("; ") || "(empty)";
  try {
    const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model, temperature: 0.6, max_tokens: 220,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Answer language: ${zh ? "Simplified Chinese" : "English"}\nTheir board: ${board}\nThey say: ${text.slice(0, 500)}` },
        ],
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const out = String(j.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    return out ? out.slice(0, 600) : null;
  } catch {
    return null;
  }
}
