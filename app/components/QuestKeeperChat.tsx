"use client";
// Quest Keeper without a login: the same job the ASI:One agent does (play your message as a Life RPG turn and show a
// quest card with a trace line), so testers can try it in any browser. The agent itself lives on Agentverse.
import { Linkify } from "./Linkify";
import { useEffect, useRef, useState } from "react";

const ASI = "https://asi1.ai/ai/quest-keeper";
const AGENTVERSE = "https://agentverse.ai/agents/details/agent1qdl036vwd2rl6k2zzqw46jphum59cpzuznlh76mtcpjqg0d0ytgh6hwp4z9/profile";
const REPO = "https://github.com/haodaz/quest-keeper";
const CHIPS = ["laundry, tax form, call mom", "laundry done", "hit tax", "talk I feel behind this week", "status"];

type Card = { me?: string; lines?: string[]; hero?: string; board?: string; trace?: string; error?: string };

const clean = (t: string) =>
  t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{25A0}-\u{25FF}]/gu, "").replace(/[ \t]{2,}/g, " ").trim();

export default function QuestKeeperChat() {
  const [session, setSession] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let s = "";
    try { s = localStorage.getItem("qk-session") || ""; } catch {}
    if (!s) { s = "qk-web-" + Math.random().toString(36).slice(2, 10); try { localStorage.setItem("qk-session", s); } catch {} }
    setSession(s);
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [cards, busy]);

  async function send(msg: string) {
    if (!msg.trim() || busy) return;
    setBusy(true);
    setText("");
    setCards((c) => [...c, { me: msg }]);
    const t0 = performance.now();
    try {
      const ask = () => fetch("/api/brain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: msg, session }) }).then((x) => x.json());
      let j = await ask();
      // a brand-new hero gets the welcome first: if they opened with something real, play it too so it is not dropped
      const welcome = (j.turns?.[0]?.replies ?? []) as { text: string }[];
      if (welcome.some((x) => x.text.includes("But you are the hero.")) && !/^(start|hi|hello|hey|help|menu|你好|开始)[!.！。\s]*$/i.test(msg.trim())) {
        const k = await ask();
        if (k.turns?.[0]) { k.turns[0].replies = [...welcome, ...(k.turns[0].replies ?? [])]; j = k; }
      }
      const ms = Math.round(performance.now() - t0);
      const turn = j.turns?.[0];
      if (!turn) throw new Error(j.error || "no reply");
      const lines = (turn.replies as { text: string }[]).flatMap((x) => clean(x.text).split("\n")).filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
      const h = j.hero;
      setCards((c) => [...c, {
        lines,
        hero: h ? `Lv ${h.level} ${h.title} · ${h.xp} XP · streak ${h.streak} · slain ${h.slain}` : undefined,
        board: h?.board?.length ? h.board.slice(0, 8).join(", ") : undefined,
        trace: turn.model ? `Life RPG + ${turn.modelName} on ${turn.provider} · ${ms} ms` : `Life RPG rules engine · ${ms} ms`,
      }]);
    } catch (e) {
      setCards((c) => [...c, { error: "The quest board did not answer. Try again in a moment." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="qk">
      <header className="qk-head">
        <p className="kicker">An ASI:One agent · Fetch.ai</p>
        <h1>Quest Keeper</h1>
        <p className="qk-sub">Tell it your to-dos. Each becomes a monster with a level; big ones split into first steps. Say “laundry done” and it strikes, keeps your XP and streak, and remembers your board.</p>
        <div className="qk-links">
          <a className="cta small" href={ASI} target="_blank" rel="noreferrer">Hire it in ASI:One</a>
          <a href={ASI} target="_blank" rel="noreferrer">@quest-keeper</a>
          <a href={AGENTVERSE} target="_blank" rel="noreferrer">Agentverse profile</a>
          <a href={REPO} target="_blank" rel="noreferrer">source</a>
        </div>
      </header>

      <section className="qk-chat" aria-live="polite">
        <p className="qk-note">Try it here, no login: this page runs the same job as the agent, on the same live Life RPG brain.</p>
        {cards.map((c, i) => c.me ? (
          <div key={i} className="qk-me">{c.me}</div>
        ) : c.error ? (
          <div key={i} className="qk-card err">{c.error}</div>
        ) : (
          <article key={i} className="qk-card">
            <h2>Quest Keeper</h2>
            {c.lines!.map((l, k) => (l.trim() && l === l.toUpperCase() && /[A-Z]/.test(l) && !/\d/.test(l) ? <b key={k} className="qk-h">{l}</b> : <p key={k}>{l || " "}</p>))}
            {c.hero ? <p className="qk-hero"><b>Hero</b> {c.hero}</p> : null}
            {c.board ? <p className="qk-hero"><b>On the board:</b> {c.board}</p> : null}
            <p className="qk-trace">{c.trace}</p>
          </article>
        ))}
        {busy ? <div className="qk-card typing">Quest Keeper is reading your list…</div> : null}
        <div ref={end} />
      </section>

      <div className="qk-chips">{CHIPS.map((c) => <button key={c} onClick={() => send(c)} disabled={busy}>{c}</button>)}</div>
      <form className="qk-input" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Your to-dos, commas between…" maxLength={400} aria-label="Message Quest Keeper" />
        <button className="cta small" disabled={busy || !text.trim()}>Send</button>
      </form>
      <p className="qk-foot">Practice saves under an anonymous id in this browser. The agent sees only a hash of your ASI:One address. Built on <a href="/">Life RPG</a>.</p>
    </main>
  );
}
