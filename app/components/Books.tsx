"use client";
// Panels that open as a book (same carved cover, tabs and pages as the menu): the Book of Words (every word the
// line understands, each one ready to text) and the Hearth (this week's board and the latest exchanges).
import { useEffect, useState, type ReactNode } from "react";
import Icon from "./Icon";
import HearthBoard from "./HearthBoard";
import type { IconName } from "@/lib/icons";

export function Book({ plaque, label, tabs, left, right, onClose, className = "" }: {
  plaque: string; label: string; tabs?: { name: string; icon: IconName; on: boolean; pick: () => void }[];
  left: ReactNode; right: ReactNode; onClose: () => void; className?: string;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className={`gm bookp ${className}`} role="dialog" aria-label={label} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="book">
        <div className="uw-plaque">{plaque}</div>
        <span className="ribbon" aria-hidden="true" />
        <div className="book-pages">
          {tabs ? (
            <div className="bk-tabs" role="tablist">
              {tabs.map((t, i) => (
                <button key={t.name} role="tab" aria-selected={t.on} className={`bk-tab t${i % 4}${t.on ? " on" : ""}`} onClick={t.pick}><Icon name={t.icon} size={22} /><span>{t.name}</span></button>
              ))}
            </div>
          ) : null}
          <div className="page left">{left}</div>
          <div className="page right">{right}</div>
        </div>
      </div>
      <button className="tk-skip gm-close" onClick={onClose}>Close</button>
    </div>
  );
}

type Word = { say: string; does: string };
const WORDS: { name: string; icon: IconName; line: string; words: Word[] }[] = [
  { name: "Fight", icon: "sword", line: "Turn your day into monsters, then bring them down.", words: [
    { say: "laundry, tax form, call mom", does: "Your to-dos, commas between. Each one appears as a monster." },
    { say: "laundry at 7pm", does: "A trap: the line texts you at seven so the Golem can't hide." },
    { say: "laundry done", does: "Strike it down. XP, gold, sometimes gear." },
    { say: "hit tax", does: "Cut one head off a big monster: one small step done." },
    { say: "skip tax", does: "Retreat for today. It grows a little overnight." },
  ] },
  { name: "Hero", icon: "helm", line: "Who you are, what you carry, where you stand.", words: [
    { say: "status", does: "Your character card: level, attributes, gear, gold." },
    { say: "profile", does: "A link to your own room in this world." },
    { say: "calendar", does: "Your traps in your phone's calendar, with alarms, kept in sync." },
    { say: "rank", does: "Where your epithet stands on this week's Hearth Board." },
    { say: "summon boss", does: "Call out the week's Hollow Warlord: every head is one of your real to-dos." },
    { say: "talk I'm stuck", does: "Tell the Keeper what weighs on you. A few kind lines back, and sharing it makes your hero stronger: WIS +1, once a day." },
    { say: "shop", does: "The merchant's wares. Then \"buy potion\" or \"use scroll on tax\"." },
  ] },
  { name: "Pass", icon: "flame", line: "With the Pass, the Keeper walks beside you.", words: [
    { say: "plan", does: "The Keeper orders your day: what first, what can wait." },
    { say: "expedition", does: "A seven-day chapter; every real win takes you a stage deeper." },
    { say: "name pet Pip", does: "Name the hearthling that hatched by your fire." },
  ] },
  { name: "The line", icon: "letter", line: "Small words that steer the line itself.", words: [
    { say: "menu", does: "Everything the line can do, in one message." },
    { say: "中文", does: "Switch to Chinese. \"English\" switches back." },
    { say: "STOP", does: "Silence the line. It never texts anyone who hasn't texted it first." },
  ] },
];

export function WordsBook({ sms, onClose }: { sms: string | null; onClose: () => void }) {
  const [tab, setTab] = useState(0);
  const ch = WORDS[tab];
  const text = (body: string) => (sms ? sms.replace(/body=[^&]*/, `body=${encodeURIComponent(body)}`) : undefined);
  return (
    <Book plaque="The Book of Words" label="Every word the line understands" onClose={onClose} className="words"
      tabs={WORDS.map((w, i) => ({ name: w.name, icon: w.icon, on: i === tab, pick: () => setTab(i) }))}
      left={
        <div className="bk-chap" key={tab}>
          <p className="bk-num">Chapter {["I", "II", "III", "IV"][tab]}</p>
          <h3>{ch.name}</h3>
          <p className="bk-line">{ch.line}</p>
          <span className="bk-flourish" aria-hidden="true" />
          <div className="wd-list">
            {ch.words.map((w) => (
              <div key={w.say} className="wd">
                <p className="wd-say">&ldquo;{w.say}&rdquo;</p>
                <p className="wd-does">{w.does}</p>
                {text(w.say) ? <a className="wd-go" href={text(w.say)}><Icon name="letter" size={13} /> Text it</a> : null}
              </div>
            ))}
          </div>
        </div>
      }
      right={
        <div className="wd-about">
          <p className="bk-num">How a quest works</p>
          <ol className="wd-steps">
            <li><b>Tell the line your day.</b> Every to-do becomes a monster with a level.</li>
            <li><b>Do the real thing.</b> Out there, in your world.</li>
            <li><b>Text &ldquo;done&rdquo;.</b> The monster falls; Hearthlight flows home to this tavern.</li>
            <li><b>Grow.</b> Levels open the Realm Gate; skipped monsters grow overnight.</li>
          </ol>
          {sms ? <a className="cta small" href={sms}><Icon name="letter" size={15} /> Text START</a> : null}
          <p className="wd-fine">An iMessage adventure built for Merry Shipmas 2026 on Linq, with an open model on Nebius. No app, no sign-up. Senders are stored only as HMAC-SHA256 hashes.</p>
          <p className="wd-links"><a href="/api/health">health</a> · <a href="/api/turns">turns</a> · <a href="/api/brain">brain</a> · <a href="https://github.com/haodaz/life-rpg">source</a></p>
        </div>
      }
    />
  );
}

type Turn = { at: string; player: string; in: string; out: string[] };
const clean = (t: string) => t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]\s?/gu, "").replace(/[\u2500-\u25FF\u2014]+/g, " ").replace(/\s{2,}/g, " ").trim();
function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`;
}

export function HearthBook({ onClose }: { onClose: () => void }) {
  const [turns, setTurns] = useState<Turn[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/turns", { cache: "no-store" }).then((r) => r.json()).then((j) => alive && setTurns(j.turns ?? [])).catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return (
    <Book plaque="The Hearth" label="Hearthlight" onClose={onClose} className="hearthb"
      left={
        <div className="bk-chap">
          <p className="bk-num">Hearthlight</p>
          <h3>The Hearth Board</h3>
          <p className="bk-line">Every real deed texted to the line feeds the flame. This week&apos;s brightest:</p>
          <span className="bk-flourish" aria-hidden="true" />
          <HearthBoard />
        </div>
      }
      right={
        <div className="hl-log">
          <p className="bk-num">Just now, by the fire</p>
          {turns === null ? <p className="bk-line">Reading the embers…</p> : turns.length === 0 ? <p className="bk-line">No deeds yet. Be the first hero.</p> : turns.map((t, i) => {
            const reply = clean(t.out[0] ?? "").split("\n").filter(Boolean).slice(0, 3).join(" · ");
            return (
              <div key={i} className="hl-entry">
                <p className="hl-meta">Hero {t.player.slice(0, 4)} · {ago(t.at)}</p>
                <p className="hl-in">&ldquo;{clean(t.in)}&rdquo;</p>
                {reply ? <p className="hl-out">{reply}</p> : null}
              </div>
            );
          })}
          <p className="wd-fine">Players show as a short hash; numbers and links are removed.</p>
        </div>
      }
    />
  );
}
