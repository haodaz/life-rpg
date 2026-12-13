"use client";
// What opens when you walk up to someone or something in the world.
import { useState } from "react";
import { BESTIARY } from "@/lib/bestiary";
import { GEAR, ITEMS } from "@/lib/engine";
import { KIND_ART, PROLOGUE, REGIONS, art, lookPortrait, monsterArt, type PublicHero } from "@/lib/world";
import TryIt from "./TryIt";
import LiveTurns from "./LiveTurns";
import Talk, { type TalkLine } from "./Talk";
import Icon from "./Icon";
import QuestStory from "./QuestStory";
import Trials from "./Trials";
import QuestLog from "./QuestLog";
import HearthBoard from "./HearthBoard";
import { ITEM_ICON, SLOT_ICON } from "@/lib/icons";

/** People you can talk to: they speak first, then (if there is one) lead you to the thing beside them. */
const NPCS: Record<string, { who: string; portrait: string; color: string; bg: string; lines: string[]; then?: { label: string; open: string }; bye: string }> = {
  patron: {
    who: "Pell the clerk", portrait: "/art/npc-clerk.webp", color: "#55739a", bg: "tavern", bye: "Wish him luck",
    lines: ["Three days I've been putting off my tax form. Every night the Tax Hydra grows another head.", "The Keeper says to cut it one step at a time. Find last year's return, that's all. Maybe tonight."],
  },
  dragon: {
    who: "Ember", portrait: "/art/npc-dragon.webp", color: "#5fae8a", bg: "tavern", bye: "Let it sleep",
    lines: ["(The little dragon opens one eye.) Mmh… you smell like unfinished laundry.", "Every time a hero finishes something out there, this fire grows warmer and I sleep better. Look, it shows who did what."],
    then: { label: "Look into the fire", open: "hearth" },
  },
  baker: {
    who: "Marta the baker", portrait: "/art/npc-baker.webp", color: "#c98a3a", bg: "tavern", bye: "Maybe later",
    lines: ["Sit, sit! You look like someone with a list as long as my arm.", "Tell it to the practice table first. It turns your chores into monsters, so you can see what you're up against. Then go do the real thing."],
    then: { label: "Sit at the practice table", open: "table" },
  },
  farmer: {
    who: "Tom the farmer", portrait: "/art/npc-farmer.webp", color: "#7a8f3a", bg: "region-1", bye: "Good luck with the field",
    lines: ["Seen the wanted posters? Half of them are my chores. The Dish Kraken's been in my sink since Tuesday.", "Every monster drops something, mind you. Beat the Laundry Golem and you get a tunic that smells like sunshine."],
    then: { label: "Read the posters", open: "posters" },
  },
  grandpa: {
    who: "Old Bram", portrait: "/art/npc-grandpa.webp", color: "#6f7d4f", bg: "region-1", bye: "Thank you, Bram",
    lines: ["When I was young, heroes fought dragons. Now they fight inboxes. Same courage, if you ask me.", "That gate over there opens wider with every level a hero earns. I only ever reached the woods."],
    then: { label: "Look at the Realm Gate", open: "gate" },
  },
  florist: {
    who: "Lise", portrait: "/art/npc-florist.webp", color: "#8e6fb0", bg: "region-1", bye: "They're lovely",
    lines: ["The mirror well shows who you're becoming. Yesterday a boy looked in and saw a Squire looking back!", "Text \"profile\" to the line and it shows you your own page. Go on, have a look."],
    then: { label: "Look into the well", open: "well" },
  },
};

/** Stripe payment link for the Hearthkeeper Pass ($3, one time). Public by design. */
const PASS_LINK = "https://buy.stripe.com/eVq3cwfaE3g1cf4bRtak000";

const MONSTERS = BESTIARY.filter((e, i, a) => a.findIndex((x) => x.name === e.name) === i);
const HEROES = [["hero-1", "Wanderer", 1], ["hero-2", "Squire", 3], ["hero-3", "Knight", 5], ["hero-4", "Champion", 8], ["hero-5", "Legend", 12]] as const;

export default function Panel({ id, sms, hero, look, onClose, onOpen }: { id: string; sms: string | null; hero?: PublicHero | null; look?: "hero_m" | "hero_f"; onClose: () => void; onOpen: (id: string) => void }) {
  if (id === "keeper") return <KeeperTalk sms={sms} look={look} onClose={onClose} />;
  if (id === "board") return <QuestStory sms={sms} onClose={onClose} onOpen={onOpen} />;
  if (id === "desk") return <QuestLog token={hero?.token} sms={sms} onClose={onClose} />;
  if (id === "trials") return <Trials stats={hero?.stats ?? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }} winsToday={hero ? hero.winsToday ?? 0 : null} onClose={onClose} />;
  if (id === "merchant-talk") return <MerchantTalk onClose={onClose} onOpen={onOpen} />;
  const npc = NPCS[id];
  if (npc) {
    const lines: TalkLine[] = npc.lines.map((text) => ({ who: npc.who, text, portrait: npc.portrait, color: npc.color }));
    return (
      <Talk bg={art(npc.bg)} lines={lines} onClose={onClose} end={
        <>
          {npc.then ? <button className="cta small" onClick={() => onOpen(npc.then!.open)}>{npc.then.label}</button> : null}
          <button className="link-btn" onClick={onClose}>{npc.bye}</button>
        </>
      } />
    );
  }
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet-panel ${id}`} onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button>
        <Body id={id} sms={sms} hero={hero ?? null} onOpen={onOpen} />
      </div>
    </div>
  );
}

const SAMPLE_TROPHIES: Record<string, number> = { golem: 3, spirit: 2, hydra: 1, kraken: 1, elemental: 2 };
const KIND_NAME: Record<string, string> = Object.fromEntries(BESTIARY.map((e) => [e.kind, e.name.replace(/^Tax |^Paperwork /, "")]));

function Body({ id, sms, hero, onOpen }: { id: string; sms: string | null; hero: PublicHero | null; onOpen: (id: string) => void }) {
  const sampleNote = hero ? null : <p className="sub">This is a sample room. Text <b>&quot;profile&quot;</b> to the line and your link opens your own room, with your real trophies.</p>;
  switch (id) {
    case "trophies": {
      const t = hero?.trophies ?? SAMPLE_TROPHIES;
      const list = Object.entries(t).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
      return (
        <>
          <p className="kicker">Trophy wall</p>
          <h2>{hero ? `${hero.name}'s victories` : "Victories"}</h2>
          <p className="sub">Every monster you finish in your world hangs here. {hero ? `${hero.slain} slain so far.` : ""}</p>
          {sampleNote}
          <div className="bestiary">
            {list.map(([k, n]) => (
              <div key={k} className="beast">
                <img src={art(KIND_ART[k] ?? "monster-shade")} alt={KIND_NAME[k] ?? k} loading="lazy" />
                <div className="beast-name">{KIND_NAME[k] ?? "Shade"}</div>
                <div className="beast-drop">× {n}</div>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "gear": {
      const ids = hero?.gear ?? ["golem", "spirit"];
      return (
        <>
          <p className="kicker">Gear stand</p>
          <h2>What you wear</h2>
          <p className="sub">Monsters sometimes drop their gear. Better pieces are worn at once and raise an attribute.</p>
          {sampleNote}
          <div className="wares">
            {ids.map((g) => GEAR[g]).filter(Boolean).map((g) => <div key={g.id} className="ware"><div className="ware-i"><Icon name={SLOT_ICON[g.slot]} size={26} /></div><div><b>{g.name}</b> · {g.stat.toUpperCase()} +{g.bonus}</div></div>)}
            {ids.length === 0 && <p className="sub">Nothing yet. Beat a monster and see what it drops.</p>}
          </div>
        </>
      );
    }
    case "desk":
      return (
        <>
          <p className="kicker">Your journal</p>
          <h2>{hero ? `${hero.name} · Lv ${hero.level} ${hero.title}` : "A blank journal"}</h2>
          {hero ? (
            <>
              <p className="sub icon-row"><Icon name="flame" size={15} /> {hero.streak}-day streak · <Icon name="sword" size={15} /> {hero.slain} slain</p>
              {hero.token ? <a className="cta small" href={`/hero/${hero.token}`}>Open your full character sheet</a> : null}
            </>
          ) : (
            <p className="sub">Your story is written by text. Send the line your to-dos; every one you finish is written here, and the realm opens as you level.</p>
          )}
          {!hero && sms ? <a className="cta small" href={sms}><Icon name="letter" size={16} /> Text START</a> : null}
        </>
      );
    case "bed":
      return (
        <>
          <p className="kicker">Your bed</p>
          <h2>Rest is allowed</h2>
          <p className="sub">Heroes rest too. Out there, a Rest Shield keeps one monster from growing overnight, and every morning at 8 the line sends you the day&apos;s board.</p>
        </>
      );
    case "merchant":
      return (
        <>
          <p className="kicker">The merchant</p>
          <h2>&quot;Gold well spent, hero.&quot;</h2>
          <p className="sub">Every item does something real. Buy and use them by text: &quot;shop&quot;, &quot;buy potion&quot;, &quot;use scroll on tax&quot;.</p>
          <div className="wares">
            {ITEMS.map((it) => <div key={it.id} className="ware"><div className="ware-i"><Icon name={ITEM_ICON[it.id] ?? "pouch"} size={26} /></div><div><b>{it.name}</b> · {it.price}g<p>{it.what}</p></div></div>)}
          </div>
          {/* the paid full version lives here, with the merchant, never on the way to START */}
          <div className="pass">
            <div className="pass-head"><Icon name="flame" size={22} /> <b>Hearthkeeper Pass</b> <span>$3, once</span></div>
            <p>The full version. A hearthling egg hatches by your fire on your next real win and grows only as you do. Expeditions open: seven-day chapters where every day you win something real takes you one stage deeper, ending at a boss made of the quest you put off longest. Text &quot;plan&quot; and the Keeper orders your day; text &quot;talk&quot; when you are tired or stuck. Every feature that follows is included.</p>
            <div className="pass-row">
              <a className="cta small" href={PASS_LINK} target="_blank" rel="noopener noreferrer">Get the pass</a>
              <span>The receipt shows a word: text &quot;unlock&quot; and that word to the line.</span>
            </div>
          </div>
          <h3 className="mt">Gear the monsters drop</h3>
          <div className="gear-grid">
            {Object.values(GEAR).slice(0, 12).map((g) => <div key={g.id} className="gear"><Icon name={SLOT_ICON[g.slot]} size={15} /> {g.name} <em>{g.stat.toUpperCase()} +{g.bonus}</em></div>)}
          </div>
        </>
      );
    case "hearth":
      return (
        <>
          <p className="kicker">The hearth</p>
          <h2>Hearthlight</h2>
          <p className="sub">The little dragon sleeps by the fire. Every real deed texted to the line feeds the flame. These are the last five, live; players show as a hash, and numbers and links are removed.</p>
          <HearthBoard />
          <h3 className="mt">Just now</h3>
          <LiveTurns />
        </>
      );
    case "table":
      return (
        <>
          <p className="kicker">Practice table</p>
          <h2>Try a duel here</h2>
          {/* Reviewer note (@danabuilds): "do I need to text my chores to get it in the game?" Yes; say so plainly. */}
          <ol className="how-real">
            <li><b>Text your chores</b> to the line from your phone. That is how they enter your game.</li>
            <li>Each one becomes a <b>monster</b>; the line reminds you when it&apos;s time.</li>
            <li>Do it for real, text <b>&quot;laundry done&quot;</b>: XP, loot, and trophies in your room here.</li>
          </ol>
          <p className="sub">This table is practice: same brain as the line (<code>POST /api/brain</code>), but nothing here is saved to your hero.</p>
          <TryIt sms={sms} />
        </>
      );
    case "gate":
      return (
        <>
          <p className="kicker">The Realm Gate</p>
          <h2>Regions open as you grow</h2>
          <p className="sub">The only way to level is to finish real things. Text &quot;profile&quot; to see your own realm.</p>
          <button className="cta trials-cta" onClick={() => onOpen("trials")}><Icon name="sword" size={18} /> Enter the Ember Trials</button>
          <p className="sub small">Five floors under the gate, fought with your real attributes. One run a day, one more for every real win.</p>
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
                  {g ? <div className="beast-drop"><Icon name={SLOT_ICON[g.slot]} size={13} /> {g.name}</div> : null}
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
function KeeperTalk({ sms, look, onClose }: { sms: string | null; look?: "hero_m" | "hero_f"; onClose: () => void }) {
  const lines: TalkLine[] = PROLOGUE.map((l) =>
    l.who === "hero"
      ? { who: "Your hero", text: l.text, portrait: lookPortrait(look), color: "#b0322a" }
      : { who: "The Keeper", text: l.text, portrait: "/art/keeper-full.webp", color: "#7d9c6c" },
  );
  return (
    <Talk bg={art("tavern")} lines={lines} onClose={onClose} end={
      <>
        {sms ? <a className="cta" href={sms}><Icon name="letter" size={16} /> Text START</a> : null}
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
