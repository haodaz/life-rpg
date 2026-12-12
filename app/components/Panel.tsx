"use client";
// What opens when you walk up to someone or something in the world.
import { useState } from "react";
import { BESTIARY } from "@/lib/bestiary";
import { GEAR, ITEMS } from "@/lib/engine";
import { PROLOGUE, REGIONS, art, monsterArt } from "@/lib/world";
import TryIt from "./TryIt";
import LiveTurns from "./LiveTurns";
import Talk, { type TalkLine } from "./Talk";

const SAMPLE: { me?: boolean; text: string }[] = [
  { me: true, text: "laundry at 7pm, tax form, call mom" },
  { text: "━━ ENCOUNTER ━━\nThree monsters appear!\n🧺 Laundry Golem Lv2  ▰▰\n📄 Tax Hydra Lv5  ▰▰▰▰▰\n📞 Spirit of Missing Lv1  ▰" },
  { text: "📄 The Tax Hydra has 3 heads. Cut them one at a time:\n① Find last year's return\n② Gather this year's forms\n③ Fill in page one, nothing more" },
  { text: "⏰ Set a trap for the Laundry Golem at 7:00 PM today? (yes / no)" },
  { me: true, text: "yes" },
  { text: "━━ TRAP SPRUNG ━━\n⏰ 7:00 PM. The Laundry Golem stirs!" },
  { me: true, text: "laundry done" },
  { text: "⚔️ You strike the Laundry Golem. 💥 CRITICAL HIT!\n+30 XP · 💰 +10g · DEX +1\n🎁 It dropped 👕 Freshly Laundered Tunic! You put it on." },
];
const MONSTERS = BESTIARY.filter((e, i, a) => a.findIndex((x) => x.name === e.name) === i);
const HEROES = [["hero-1", "Wanderer", 1], ["hero-2", "Squire", 3], ["hero-3", "Knight", 5], ["hero-4", "Champion", 8], ["hero-5", "Legend", 12]] as const;

export default function Panel({ id, sms, onClose, onOpen }: { id: string; sms: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  if (id === "keeper") return <KeeperTalk sms={sms} onClose={onClose} />;
  if (id === "merchant-talk") return <MerchantTalk onClose={onClose} onOpen={onOpen} />;
  if (id === "patron") return (
    <Talk bg={art("tavern")} onClose={onClose} lines={[
      { who: "A tired patron", color: "#55739a", text: "Three days I've been putting off my tax form. Every night the Tax Hydra grows another head." },
      { who: "A tired patron", color: "#55739a", text: "The Keeper says to cut it one step at a time. Find last year's return, that's all. Maybe tonight." },
    ]} end={<button className="link-btn" onClick={onClose}>Wish them luck</button>} />
  );
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet-panel ${id}`} onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={onClose} aria-label="Close">✕</button>
        <Body id={id} sms={sms} />
      </div>
    </div>
  );
}

function Body({ id, sms }: { id: string; sms: string | null }) {
  switch (id) {
    case "board":
      return (
        <>
          <p className="kicker">Quest board</p>
          <h2>How a quest works</h2>
          <div className="steps">
            <div className="step"><div className="step-n">I</div><h3>Tell the realm</h3><p>Text your real to-dos to the line, commas between them. Each becomes a monster, levelled by how heavy it sounds.</p></div>
            <div className="step"><div className="step-n">II</div><h3>The realm answers</h3><p>Big monsters split into three small first steps. Add a time and the line texts you first when it&apos;s time to strike.</p></div>
            <div className="step"><div className="step-n">III</div><h3>Light flows home</h3><p>Finish it, text back. XP, gold and gear; your attributes grow, and Hearthlight keeps the realm alive.</p></div>
          </div>
          <div className="phone"><div className="thread">{SAMPLE.map((b, i) => <div key={i} className={b.me ? "bubble me" : "bubble them"}>{b.text}</div>)}</div></div>
          <ul className="rules">
            <li><b>START</b> → you wake in this tavern. Reply a number: quest board, character sheet, merchant, pack, traps. <b>&quot;name Aria&quot;</b> names your hero.</li>
            <li><b>&quot;hit tax&quot;</b> cuts one head off. <b>&quot;laundry done&quot;</b> strikes it down. Skip one and it grows overnight.</li>
            <li><b>Talk normally</b>, in English or <b>中文</b>. An open model on Nebius reads messy lists and questions; a question never becomes a monster.</li>
          </ul>
          {sms ? <a className="cta" href={sms}>💬 Take the first quest</a> : null}
        </>
      );
    case "merchant":
      return (
        <>
          <p className="kicker">The merchant</p>
          <h2>&quot;Gold well spent, hero.&quot;</h2>
          <p className="sub">Every item does something real. Buy and use them by text: &quot;shop&quot;, &quot;buy potion&quot;, &quot;use scroll on tax&quot;.</p>
          <div className="wares">
            {ITEMS.map((it) => <div key={it.id} className="ware"><div className="ware-i">{it.emoji}</div><div><b>{it.name}</b> · {it.price}g<p>{it.what}</p></div></div>)}
          </div>
          <h3 className="mt">Gear the monsters drop</h3>
          <div className="gear-grid">
            {Object.values(GEAR).slice(0, 12).map((g) => <div key={g.id} className="gear"><span>{g.emoji}</span> {g.name} <em>{g.stat.toUpperCase()} +{g.bonus}</em></div>)}
          </div>
        </>
      );
    case "hearth":
      return (
        <>
          <p className="kicker">The hearth</p>
          <h2>Hearthlight</h2>
          <p className="sub">The little dragon sleeps by the fire. Every real deed texted to the line feeds the flame. These are the last five, live; players show as a hash, and numbers and links are removed.</p>
          <LiveTurns />
        </>
      );
    case "table":
      return (
        <>
          <p className="kicker">Practice table</p>
          <h2>Try a duel here</h2>
          <p className="sub">The same brain the iMessage line uses, through <code>POST /api/brain</code>. The real game lives in your Messages.</p>
          <TryIt />
        </>
      );
    case "gate":
      return (
        <>
          <p className="kicker">The Realm Gate</p>
          <h2>Regions open as you grow</h2>
          <p className="sub">The only way to level is to finish real things. Text &quot;profile&quot; to see your own realm.</p>
          <div className="regions">
            {REGIONS.map((r) => (
              <div key={r.art} className={r.level > 1 ? "region locked" : "region"}>
                <img src={art(r.art)} alt={r.name} />
                <div className="region-text"><div className="region-name">{r.name}</div><div className="region-line">Level {r.level} · {r.line}</div></div>
              </div>
            ))}
          </div>
        </>
      );
    case "posters":
      return (
        <>
          <p className="kicker">Wanted</p>
          <h2>Monsters of the human world</h2>
          <p className="sub">They spawn from what you text. Each one drops its own gear.</p>
          <div className="bestiary">
            {MONSTERS.map((e) => {
              const g = GEAR[e.kind];
              return (
                <div key={e.name} className="beast">
                  <img src={art(monsterArt(e.name))} alt={e.name} loading="lazy" />
                  <div className="beast-name">{e.name}</div>
                  <div className="beast-from">from “{e.keys.slice(0, 3).join("”, “")}”</div>
                  {g ? <div className="beast-drop">{g.emoji} {g.name}</div> : null}
                </div>
              );
            })}
          </div>
        </>
      );
    case "well":
      return (
        <>
          <p className="kicker">Mirror well</p>
          <h2>Who you are becoming</h2>
          <p className="sub">Look into the water and you see your hero. Text <b>&quot;profile&quot;</b> to the line for a private link to your own page: portrait, attributes, gear, quest board and realm. Anyone with the link can look; only real deeds change it.</p>
          <div className="heroes">
            {HEROES.map(([a, t, lv]) => <figure key={a}><img src={art(a)} alt={t} /><figcaption>{t}<span>Lv {lv}</span></figcaption></figure>)}
          </div>
        </>
      );
    default:
      return (
        <>
          <p className="kicker">Guide</p>
          <h2>Life RPG</h2>
          <p className="sub">An iMessage text adventure where your real to-dos are the monsters. Built for Merry Shipmas 2026 on Linq, with an open model on Nebius.</p>
          <ul className="rules">
            <li>Walk around: the Keeper, the quest board, the merchant and the hearth are in the tavern; the Realm Gate, the wanted posters and the mirror well are outside.</li>
            <li>Play for real: {sms ? <a href={sms}>text START</a> : "text START"} from your phone. No app, no sign-up. STOP silences the line.</li>
            <li>Privacy: senders are stored only as HMAC-SHA256 hashes; the line never texts anyone who hasn&apos;t texted it first.</li>
          </ul>
          <p className="links"><a href="/api/health">/api/health</a> · <a href="/api/turns">/api/turns</a> · <a href="/api/brain">/api/brain</a> · <a href="https://github.com/haodaz/life-rpg">GitHub</a></p>
        </>
      );
  }
}

/** The Keeper explains the bargain; the last beat turns the scene and your hero holds the phone out to you. */
function KeeperTalk({ sms, onClose }: { sms: string | null; onClose: () => void }) {
  const lines: TalkLine[] = PROLOGUE.map((l) =>
    l.who === "hero"
      ? { who: "Your hero", text: l.text, art: art("hero-phone"), color: "#b0322a" }
      : { who: "The Keeper", text: l.text, portrait: "/art/keeper-full.webp", color: "#7d9c6c" },
  );
  return (
    <Talk bg={art("tavern")} lines={lines} onClose={onClose} end={
      <>
        {sms ? <a className="cta" href={sms}>💬 Text START</a> : null}
        <button className="link-btn" onClick={onClose}>Look around first</button>
      </>
    } />
  );
}

function MerchantTalk({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const m = { who: "The Merchant", portrait: "/art/merchant-full.webp", color: "#a5683f" };
  const lines: TalkLine[] = [
    { ...m, text: "Ho there, hero! Everything I sell does something real, out in your world. No trinkets for show." },
    { ...m, text: "A Focus Potion starts a true 25-minute timer, and I'll send word when it wears off. A Scroll of Splitting cuts any monster into three small steps." },
    { ...m, text: "Gold comes from monsters you finish. Text \"shop\" to the line and pay me a visit any time." },
  ];
  return <Talk bg={art("tavern")} lines={lines} onClose={onClose} end={<button className="cta small" onClick={() => onOpen("merchant")}>See the wares</button>} />;
}
