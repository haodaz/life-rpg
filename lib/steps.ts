// Big monsters get "heads": three small, concrete steps. An open model writes them when configured;
// otherwise a hand-written plan per monster kind. Either way the reply never waits more than a few seconds.
import type { Kind } from "./bestiary";

const PLANS: Partial<Record<Kind, string[]>> & { tax: string[]; shade: string[] } = {
  tax: ["Find last year's return", "Gather this year's forms (W-2, 1099s)", "Fill in page one, nothing more"],
  hydra: ["Find the form and open it", "Gather the info it asks for", "Fill it in and send it"],
  dragon: ["Write a 3-line outline", "Draft the first part, messy is fine", "Polish it and send"],
  mimic: ["Get boxes and tape", "Pack one shelf", "Label the boxes"],
  basilisk: ["Open the bill or bank app", "Check the amount and due date", "Pay it or schedule it"],
  swarm: ["Reproduce it once", "Find the line that breaks", "Fix it, test it, push it"],
  lich: ["Pick one chapter or topic", "25 minutes, phone in another room", "Write 3 things you learned"],
  troll: ["Put your shoes on", "Do the first 10 minutes", "Finish and stretch"],
  wyrm: ["Find the paperwork or number", "Book a slot", "Show up"],
  elemental: ["Clear one surface", "Do the floor", "Take the trash out"],
  shade: ["Decide the very first action", "Do it for 10 minutes", "Finish it, or plan the rest"],
};

const PLANS_ZH: Partial<Record<Kind, string[]>> & { tax: string[]; shade: string[] } = {
  tax: ["找出去年的报税单", "收齐今年的表格（W-2、1099）", "只填第一页，别的先不管"],
  hydra: ["找到表格并打开", "备好它要的资料", "填完并提交"],
  dragon: ["写一个三行提纲", "先写第一部分，乱一点没关系", "润色后发出去"],
  mimic: ["准备好箱子和胶带", "先装一层架子", "给箱子贴标签"],
  basilisk: ["打开账单或银行 App", "看清金额和截止日", "付掉或设好自动付款"],
  swarm: ["先复现一次", "找到出错的那一行", "修好、测试、推上去"],
  lich: ["选一章或一个主题", "25 分钟，手机放到别的房间", "写下学到的 3 件事"],
  troll: ["先把鞋穿上", "做前 10 分钟", "做完，拉伸一下"],
  wyrm: ["找到资料或电话", "约一个时间", "按时到场"],
  elemental: ["先清出一个台面", "再弄地板", "把垃圾带出去"],
  shade: ["想好第一个动作", "先做 10 分钟", "做完，或者排好剩下的"],
};

export function templateSteps(task: string, kind: Kind, lang: "en" | "zh" = "en"): string[] {
  const plans = lang === "zh" ? PLANS_ZH : PLANS;
  if (/\btax(es)?\b|税/i.test(task)) return plans.tax;
  return plans[kind] ?? plans.shade;
}

/** Ask an OpenAI-compatible endpoint (Fireworks, Nebius, OpenAI…) for 3 steps. Null on any failure. */
export async function modelSteps(task: string, timeoutMs = 5000, lang?: "en" | "zh"): Promise<string[] | null> {
  const language = lang === "zh" || /[\u3400-\u9fff]/.test(task) ? "Simplified Chinese" : "English";
  const base = process.env.LLM_BASE_URL;
  const key = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  if (!base || !key || !model) return null;
  try {
    const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 120,
        messages: [
          {
            role: "system",
            content:
              "You break a person's to-do into exactly 3 concrete first steps. Each step takes under 15 minutes, starts with a verb, and is at most 7 words. " +
              `Write the steps in ${language}. Reply with only a JSON array of 3 strings.`,
          },
          { role: "user", content: task },
        ],
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const text: string = j.choices?.[0]?.message?.content ?? "";
    const arr = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
    if (!Array.isArray(arr) || arr.length < 2) return null;
    return arr.slice(0, 3).map((s: unknown) => String(s).trim().slice(0, 60)).filter(Boolean);
  } catch {
    return null;
  }
}
