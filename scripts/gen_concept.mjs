// Generate ONE concept image with a Gemini image model (after drago's gen_concept.mjs). Reads GEMINI_API_KEY
// from this project's .env.local only. One call per run, no batching; an existing output is never re-paid.
//   node scripts/gen_concept.mjs <out.jpg> <prompt.txt> [--model=gemini-3-pro-image] [--aspect=21:9] [--size=2K] [--ref=path]
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envLine = fs.readFileSync(join(root, ".env.local"), "utf8").split("\n").find((l) => l.startsWith("GEMINI_API_KEY="));
if (!envLine) { console.error("GEMINI_API_KEY missing in .env.local"); process.exit(1); }
const KEY = envLine.slice(envLine.indexOf("=") + 1).trim();
const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => { const [k, v = "1"] = a.slice(2).split("="); return [k, v]; }));
const [out, promptFile] = args.filter((a) => !a.startsWith("--"));
if (fs.existsSync(out) && !flags.force) { console.log("exists, skipped (no call)", out); process.exit(0); }
const model = flags.model || "gemini-3-pro-image";
const parts = [];
if (flags.ref) parts.push({ inlineData: { mimeType: /\.jpe?g$/i.test(flags.ref) ? "image/jpeg" : "image/png", data: fs.readFileSync(flags.ref).toString("base64") } });
parts.push({ text: fs.readFileSync(promptFile, "utf8").trim() });
const t0 = Date.now();
const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: "POST", headers: { "x-goog-api-key": KEY, "content-type": "application/json" },
  body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: flags.aspect || "21:9", imageSize: flags.size || "2K" } } }),
});
const data = await res.json();
if (data.error) { console.error("API error", data.error.code, String(data.error.message).slice(0, 300)); process.exit(1); }
const img = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.error("no image:", JSON.stringify(data, (k, v) => (k === "data" ? "…" : v)).slice(0, 400)); process.exit(1); }
fs.mkdirSync(dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(img.inlineData.data, "base64"));
fs.appendFileSync(join(root, "art/concepts/usage.jsonl"), JSON.stringify({ at: new Date().toISOString(), out, model, ms: Date.now() - t0 }) + "\n");
console.log("saved", out, `${Date.now() - t0}ms`);
