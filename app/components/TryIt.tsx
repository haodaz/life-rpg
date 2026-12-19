"use client";
import { Linkify } from "./Linkify";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

type Bubble = { me?: boolean; text: string; img?: string; trace?: string };

// the signature line first: a stranger should see monsters on the first tap
const CHIPS = ["laundry at 7pm, tax form, call mom", "menu", "yes", "laundry done", "hit tax", "can I change the language?", "晚上8点洗碗，交论文"];

function newSession() {
  return "web-" + Math.random().toString(36).slice(2, 10);
}

export default function TryIt({ sms }: { sms?: string | null } = {}) {
  const [session, setSession] = useState("");
  const [thread, setThread] = useState<Bubble[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [secs, setSecs] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let s = "";
    try { s = localStorage.getItem("lrpg-session") || ""; } catch {}
    if (!s) {
      s = newSession();
      try { localStorage.setItem("lrpg-session", s); } catch {}
    }
    setSession(s);
  }, []);

  useEffect(() => {
    if (!busy) return;
    setSecs(0);
    const t = setInterval(() => setSecs((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [thread, busy]);

  async function send(msg: string) {
    if (!msg.trim() || busy) return;
    setBusy(true);
    setText("");
    setThread((t) => [...t, { me: true, text: msg }]);
    try {
      const r = await fetch("/api/brain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: msg, session, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
      const j = await r.json();
      const raw: { text: string; card?: unknown }[] = j.turns?.[0]?.replies ?? [];
      const replies: Bubble[] = await Promise.all(
        raw.map(async (x) => {
          if (!x.card) return { text: x.text };
          try {
            const img = await fetch("/api/card", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(x.card) });
            return { text: x.text, img: img.ok ? URL.createObjectURL(await img.blob()) : undefined };
          } catch { return { text: x.text }; }
        }),
      );
      // a trace under the answer: which brain answered and how fast (the model only runs when the rules need it)
      const tn = j.turns?.[0];
      const trace = tn ? (tn.model ? `${tn.modelName} · ${tn.provider} · ${(tn.ms / 1000).toFixed(1)} s` : `Rules engine · ${tn.ms} ms · no model call needed`) : undefined;
      setThread((t) => [...t, ...(replies.length ? replies : [{ text: j.error || "(no reply)" }]), ...(trace ? [{ text: "", trace }] : [])]);
    } catch {
      setThread((t) => [...t, { text: "Connection lost. Try again." }]);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    const s = newSession();
    try { localStorage.setItem("lrpg-session", s); } catch {}
    setSession(s);
    setThread([]);
  }

  return (
    <div className="try">
      <div className={thread.length === 0 ? "thread try-thread empty-start" : "thread try-thread"} ref={box}>
        {thread.length === 0 && <div className="empty">Tap the first line below, or type your own to-dos.</div>}
        {thread.map((b, i) => (
          b.trace ? <div key={i} className="try-trace"><Icon name="flame" size={11} /> {b.trace}</div> :
          <div key={i} className={b.me ? "bubble me" : "bubble them"}>
            {b.img && <img className="card-img" src={b.img} alt="Battle card" />}
            {b.text ? <Linkify text={b.text} /> : null}
            {/* reviewer note (@duc-34): XP here looked real while the hero stayed Lv 1; say so right where the XP is */}
            {!b.me && b.text && /\bXP\b|Lv\s?\d/.test(b.text) ? <span className="try-stamp">Practice · not saved to your hero. Text START to keep XP for real.</span> : null}
          </div>
        ))}
        {busy && <div className="sent-tag">Delivered <Icon name="check" size={11} stroke={2.4} /></div>}
        {busy && (
          <div className="bubble them typing" role="status" aria-live="polite">
            <span className="dots3"><i /><i /><i /></span> The Keeper is writing your battle… <b>{secs}s</b>
          </div>
        )}
        {thread.length > 1 && !busy && (
          <div className="try-real">
            Finished one? Type &quot;laundry done&quot; (or &quot;done&quot; + its name) to strike it. Practice only, not saved: text the line to make these real.
            {sms ? <a className="cta small" href={sms}><Icon name="letter" size={15} /> Text START</a> : null}
          </div>
        )}
      </div>
      <div className="chips">
        {CHIPS.map((c) => <button key={c} onClick={() => send(c)} disabled={busy}>{c}</button>)}
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="iMessage" aria-label="Message" maxLength={300} />
        <button type="submit" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Send"}</button>
      </form>
      <button className="link" onClick={reset}>New hero</button>
    </div>
  );
}
