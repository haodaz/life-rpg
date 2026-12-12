// Linq Partner API v3: verify inbound webhooks (Standard Webhooks) and send replies.
import crypto from "node:crypto";
import type { Reply } from "./engine";

const BASE = process.env.LINQ_API_BASE || "https://api.linqapp.com/api/partner/v3";
const TOLERANCE_S = 300;

export type Verdict = { ok: true } | { ok: false; reason: string };

/** Standard Webhooks check: HMAC-SHA256 over `${id}.${timestamp}.${rawBody}`, 5-minute replay guard. */
export function verifyWebhook(secret: string, rawBody: string, headers: Headers, nowS = Math.floor(Date.now() / 1000)): Verdict {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sig = headers.get("webhook-signature");
  if (!id || !ts || !sig) return { ok: false, reason: "missing signature headers" };
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(nowS - t) > TOLERANCE_S) return { ok: false, reason: "timestamp outside 5 minutes" };
  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = crypto.createHmac("sha256", key).update(`${id}.${ts}.${rawBody}`).digest();
  const ok = sig.split(" ").some((s) => {
    const [v, b64] = s.split(",");
    if (v !== "v1" || !b64) return false;
    const got = Buffer.from(b64, "base64");
    return got.length === expected.length && crypto.timingSafeEqual(got, expected);
  });
  return ok ? { ok: true } : { ok: false, reason: "bad signature" };
}

/** Test helper and local simulator: sign a body the way Linq does. */
export function signWebhook(secret: string, id: string, ts: number, rawBody: string): string {
  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  return "v1," + crypto.createHmac("sha256", key).update(`${id}.${ts}.${rawBody}`).digest("base64");
}

export type Inbound = { eventId: string; chatId: string; handle: string; text: string; isGroup: boolean };

/** Pull what we need from message.received, for both webhook versions (2026-02-03 and 2025-01-01). */
export function readInbound(evt: any): Inbound | null {
  if (evt?.event_type !== "message.received") return null;
  const d = evt.data ?? {};
  const chatId = d.chat?.id ?? d.chat_id;
  const handle = d.sender_handle?.handle ?? d.from_handle?.handle ?? d.from;
  const fromMe = d.direction === "outbound" || d.sender_handle?.is_me || d.is_from_me;
  const parts: any[] = d.parts ?? d.message?.parts ?? [];
  const text = parts.filter((p) => p?.type === "text").map((p) => p.value).join("\n").trim();
  if (!chatId || !handle || fromMe || !text) return null;
  return { eventId: evt.event_id, chatId, handle, text, isGroup: Boolean(d.chat?.is_group ?? d.is_group) };
}

async function call(path: string, init: RequestInit): Promise<Response> {
  const key = process.env.LINQ_API_KEY || process.env.LINQ_API_TOKEN;
  if (!key) throw new Error("LINQ_API_KEY is not set");
  return fetch(BASE + path, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(8000),
  });
}

export async function startTyping(chatId: string): Promise<void> {
  try { await call(`/chats/${chatId}/typing`, { method: "POST" }); } catch { /* cosmetic */ }
}

/** Pre-upload a PNG (works without a public URL) and return its attachment id. */
export async function uploadPng(png: Buffer, filename = "battle.png"): Promise<string | null> {
  try {
    const r = await call(`/attachments`, { method: "POST", body: JSON.stringify({ filename, content_type: "image/png", size_bytes: png.length }) });
    if (!r.ok) { console.error("attachment create failed", r.status, (await r.text()).slice(0, 200)); return null; }
    const j: any = await r.json();
    const up = await fetch(j.upload_url, { method: "PUT", headers: { ...(j.required_headers ?? {}), "Content-Type": "image/png" }, body: new Uint8Array(png), signal: AbortSignal.timeout(8000) });
    if (!up.ok) { console.error("attachment upload failed", up.status); return null; }
    return j.attachment_id ?? j.id ?? null;
  } catch (e) {
    console.error("attachment error", e);
    return null;
  }
}

export async function sendReply(chatId: string, reply: Reply, attachmentId?: string | null): Promise<{ ok: boolean; status: number; body?: string }> {
  const parts: Record<string, unknown>[] = [];
  if (attachmentId) parts.push({ type: "media", attachment_id: attachmentId });
  parts.push({ type: "text", value: reply.text });
  const message: Record<string, unknown> = { parts };
  if (reply.effect) message.effect = reply.effect;
  const post = () => call(`/chats/${chatId}/messages`, { method: "POST", body: JSON.stringify({ message }) });
  let res = await post();
  if (!res.ok && res.status >= 400 && res.status < 500 && res.status !== 403 && (reply.effect || attachmentId)) {
    // Extras should never cost the reply: retry as plain text.
    console.error("send with extras failed", res.status, (await res.text()).slice(0, 200));
    delete message.effect;
    message.parts = [{ type: "text", value: reply.text }];
    res = await post();
  }
  return { ok: res.ok, status: res.status, body: res.ok ? undefined : (await res.text()).slice(0, 300) };
}
