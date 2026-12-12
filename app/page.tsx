import TryIt from "./components/TryIt";
import LiveTurns from "./components/LiveTurns";

export const dynamic = "force-dynamic";

const SAMPLE: { me?: boolean; text: string }[] = [
  { me: true, text: "laundry at 7pm, tax form, call mom" },
  { text: "━━ ENCOUNTER ━━\nThree monsters appear!\n🧺 Laundry Golem Lv2  ▰▰\n📄 Tax Hydra Lv5  ▰▰▰▰▰\n📞 Spirit of Missing Lv1  ▰" },
  { text: "📄 The Tax Hydra has 3 heads. Cut them one at a time:\n① Find last year's return\n② Gather this year's forms\n③ Fill in page one, nothing more" },
  { text: "⏰ Set a trap for the Laundry Golem at 7:00 PM today? (yes / no)" },
  { me: true, text: "yes" },
  { text: "━━ TRAP SPRUNG ━━\n⏰ 7:00 PM. The Laundry Golem stirs!" },
  { me: true, text: "laundry done" },
  { text: "⚔️ You strike the Laundry Golem. 💥 CRITICAL HIT!\n+30 XP · 💰 +10g\nXP ▰▰▰▰▰▰▱▱▱▱ 30/50" },
];

export default function Home() {
  const number = (process.env.NEXT_PUBLIC_LINQ_NUMBER || "").replace(/[^\d+]/g, "");
  const sms = number ? `sms:${number}?&body=START` : null;
  return (
    <main className="wrap">
      <section className="hero">
        <p className="eyebrow">An iMessage RPG</p>
        <h1>Life RPG</h1>
        <p className="tagline">Life is an RPG. But you are the hero.</p>
        <p className="lede">Text your to-dos. They turn into monsters. Big ones split into small first steps, and I text you when it&apos;s time to strike. Finish the task, text back, win the fight.</p>
        {sms ? <a className="cta" href={sms}>💬 Text START to play</a> : <span className="cta cta-off">💬 Number coming soon</span>}
        <p className="fine">Opens Messages with START ready to send. No app, no sign-up.</p>
      </section>

      <section className="card">
        <h2>How a day plays</h2>
        <div className="thread">
          {SAMPLE.map((b, i) => <div key={i} className={b.me ? "bubble me" : "bubble them"}>{b.text}</div>)}
        </div>
        <ul className="rules">
          <li><b>START</b> → you wake in a tavern, old text-adventure style. Obvious exits: quest board, character sheet, merchant, pack, traps. Text <b>&quot;name Aria&quot;</b> to name your hero.</li>
          <li><b>Real wins raise real stats</b>: calls raise CHA, chores DEX, taxes and deadlines STR, study INT, steps WIS, streaks CON. Monsters drop gear: beat the Tax Hydra, wear its Hydra-Scale Helm.</li>
          <li><b>Text to-dos</b> with commas → monsters appear, levelled by how heavy they sound.</li>
          <li><b>Big ones get heads</b>: three small first steps. <b>&quot;hit tax&quot;</b> cuts one off.</li>
          <li><b>&quot;laundry at 7pm&quot;</b> → I set a trap and text you at 7. Every morning at 8: the day&apos;s board.</li>
          <li><b>&quot;laundry done&quot;</b> → you strike: XP, gold, levels. Skip one and it grows overnight.</li>
          <li><b>Shop</b>: Focus Potion (a real 25-min timer), Scroll of Splitting, Rest Shield, Real Treat.</li>
          <li><b>Talk normally.</b> An open model on Nebius reads messy lists and questions, so a question never turns into a monster. English or <b>中文</b>.</li>
        </ul>
      </section>

      <section className="card">
        <h2>Try the brain here</h2>
        <p className="sub">The same game engine the iMessage line uses, through <code>POST /api/brain</code>.</p>
        <TryIt />
      </section>

      <section className="card">
        <h2>Live from the line</h2>
        <p className="sub">The last five real iMessage turns. Players show as a hash; numbers, emails and links are removed.</p>
        <LiveTurns />
      </section>

      <footer className="foot">
        <a href="/api/health">/api/health</a> · <a href="/api/turns">/api/turns</a> · <a href="/api/brain">/api/brain</a>
        <div>Built for Merry Shipmas 2026 on Linq.</div>
      </footer>
    </main>
  );
}
