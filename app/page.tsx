import TryIt from "./components/TryIt";
import LiveTurns from "./components/LiveTurns";
import Prologue from "./components/Prologue";
import { BESTIARY } from "@/lib/bestiary";
import { GEAR } from "@/lib/engine";
import { REGIONS, art, monsterArt } from "@/lib/world";

export const dynamic = "force-dynamic";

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

const STEPS = [
  { n: "I", t: "Tell the realm", d: "Text your real to-dos to the line, commas between them. Each one becomes a monster, levelled by how heavy it sounds." },
  { n: "II", t: "The realm answers", d: "Big monsters split into three small first steps. Add a time and the line texts you first when it's time to strike." },
  { n: "III", t: "Light flows home", d: "Finish it in your world and text back. You win XP, gold and gear, your attributes grow, and Hearthlight keeps the realm alive." },
];

// One bestiary card per monster type (the first entry of each name), with the gear it drops.
const MONSTERS = BESTIARY.filter((e, i, a) => a.findIndex((x) => x.name === e.name) === i);

export default function Home() {
  const number = (process.env.NEXT_PUBLIC_LINQ_NUMBER || "").replace(/[^\d+]/g, "");
  const sms = number ? `sms:${number}?&body=START` : null;
  return (
    <main className="site">
      <nav className="topbar">
        <span className="brand">Life RPG</span>
        {sms ? <a className="cta small" href={sms}>💬 Text START</a> : null}
      </nav>

      <header className="title-page">
        <p className="kicker">An iMessage text adventure</p>
        <h1>Life RPG</h1>
        <p className="tagline">Life is an RPG. But you are the hero.</p>
        <p className="lede">Your real to-dos become monsters. Big ones split into small first steps, the line texts you when it&apos;s time to strike, and every finished task makes you stronger. No app, no sign-up.</p>
        {sms ? <a className="cta" href={sms}>💬 Text START to play</a> : <span className="cta cta-off">Number coming soon</span>}
        <p className="fine">Opens Messages with START ready to send.</p>
      </header>

      <Prologue sms={sms} />

      <section className="block">
        <h2 className="h-fancy">The bargain</h2>
        <div className="steps">
          {STEPS.map((s) => (
            <div key={s.n} className="step">
              <div className="step-n">{s.n}</div>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="block">
        <h2 className="h-fancy">A day in the realm</h2>
        <p className="sub center">What it looks like in Messages.</p>
        <div className="phone">
          <div className="thread">
            {SAMPLE.map((b, i) => <div key={i} className={b.me ? "bubble me" : "bubble them"}>{b.text}</div>)}
          </div>
        </div>
        <ul className="rules">
          <li><b>START</b> → you wake in a tavern. Obvious exits: quest board, character sheet, merchant, pack, traps. Text <b>&quot;name Aria&quot;</b> to name your hero.</li>
          <li><b>&quot;hit tax&quot;</b> cuts one head off a big monster. <b>&quot;laundry done&quot;</b> strikes it down. Skip one and it grows overnight.</li>
          <li><b>Real wins raise real stats</b>: calls raise CHA, chores DEX, taxes and deadlines STR, study INT, steps WIS, streaks CON. Monsters drop gear.</li>
          <li><b>&quot;profile&quot;</b> → a private link to your hero page: portrait, attributes, gear, quest board and the realm you&apos;ve opened. You can look; only real deeds change it.</li>
          <li><b>Talk normally</b>, in English or <b>中文</b>. An open model on Nebius reads messy lists and questions, so a question never turns into a monster.</li>
        </ul>
      </section>

      <section className="block">
        <h2 className="h-fancy">Bestiary</h2>
        <p className="sub center">Monsters spawn from what you text. Each drops its own gear.</p>
        <div className="bestiary">
          {MONSTERS.map((e) => {
            const g = GEAR[e.kind];
            return (
              <div key={e.name} className="beast">
                <img src={art(monsterArt(e.name))} alt={e.name} loading="lazy" />
                <div className="beast-name">{e.name}</div>
                <div className="beast-from">from “{e.keys.slice(0, 3).join("”, “")}”</div>
                {g ? <div className="beast-drop">{g.emoji} {g.name} · {g.stat.toUpperCase()} +{g.bonus}</div> : null}
              </div>
            );
          })}
          <div className="beast">
            <img src={art("monster-shade")} alt="Shade" loading="lazy" />
            <div className="beast-name">Shade of …</div>
            <div className="beast-from">from anything else</div>
            <div className="beast-drop">✨ Shard of Shadow · WIS +1</div>
          </div>
        </div>
      </section>

      <section className="block">
        <h2 className="h-fancy">The realm</h2>
        <p className="sub center">New regions open as your hero levels up. The only way to level is to finish real things.</p>
        <div className="regions">
          {REGIONS.map((r) => (
            <div key={r.art} className="region">
              <img src={art(r.art)} alt={r.name} loading="lazy" />
              <div className="region-text">
                <div className="region-name">{r.name}</div>
                <div className="region-line">Level {r.level} · {r.line}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="block card">
        <h2 className="h-fancy">Try it at the tavern table</h2>
        <p className="sub">The same brain the iMessage line uses, through <code>POST /api/brain</code>.</p>
        <TryIt />
      </section>

      <section className="block card">
        <h2 className="h-fancy">Live from the line</h2>
        <p className="sub">The last five real iMessage turns. Players show as a hash; numbers, emails and links are removed.</p>
        <LiveTurns />
      </section>

      <footer className="foot">
        <a href="/api/health">/api/health</a> · <a href="/api/turns">/api/turns</a> · <a href="/api/brain">/api/brain</a> · <a href="https://github.com/haodaz/life-rpg">GitHub</a>
        <div>Built for Merry Shipmas 2026 on Linq, with an open model on Nebius.</div>
      </footer>
    </main>
  );
}
