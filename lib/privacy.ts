import crypto from "node:crypto";

function secret(): string {
  const s = process.env.HASH_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("HASH_SECRET is not set");
  return "local-dev-only";
}

/** HMAC-SHA256 of a normalised handle. The raw number is never stored. */
export function hashHandle(handle: string): string {
  const norm = handle.trim().toLowerCase().replace(/[\s()-]/g, "");
  return crypto.createHmac("sha256", secret()).update(norm).digest("hex");
}

/** For the public mirror: drop numbers, emails, links and @handles. */
export function redact(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/@\w+/g, "@[name]")
    .replace(/\+?\d[\d\s().-]{5,}\d/g, "[number]");
}
