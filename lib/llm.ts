// The open model behind the line: Qwen3-30B-A3B on Nebius Token Factory (OpenAI-compatible).
// The key comes from LLM_API_KEY; the endpoint and model can be overridden, and default to Nebius.
export const NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1";
export const DEFAULT_MODEL = "Qwen/Qwen3-30B-A3B-Instruct-2507";

export function llm() {
  return {
    base: process.env.LLM_BASE_URL || NEBIUS_BASE_URL,
    key: process.env.LLM_API_KEY,
    model: process.env.LLM_MODEL || DEFAULT_MODEL,
  };
}

/** What the web shows in its trace badge: the model's short name and who serves it. */
export function modelLabel() {
  const { base, model } = llm();
  return { model: model.split("/").pop() ?? model, provider: base.includes("nebius") ? "Nebius Token Factory" : new URL(base).host };
}
