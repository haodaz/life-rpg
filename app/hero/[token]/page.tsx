// A hero's private page: the whole realm in full color. Read-only by design:
// the only way to change anything here is to finish something real and text the line.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { heroByToken } from "@/lib/game";
import { GEAR, ITEMS, SLOTS, stats, title, worn, xpIntoLevel, type Slot } from "@/lib/engine";
import { REGIONS, art, hearthlight, heroArt, monsterArt, monsterLine } from "@/lib/world";
import Icon from "@/app/components/Icon";
import { ITEM_ICON, SLOT_ICON } from "@/lib/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your realm · Life RPG", robots: { index: false, follow: false } };

const SLOT_LABEL: Record<Slot, string> = { head: "Head", body: "Body", hands: "Hands", weapon: "Weapon", trinket: "Trinket" };
const STAT_INFO: [string, string, string][] = [
  ["str", "Strength", "heavy quests: taxes, deadlines, moves"],
  ["dex", "Dexterity", "chores around the house"],
  ["con", "Constitution", "streaks, workouts, sleep"],
  ["int", "Intelligence", "study, code, bills"],
  ["wis", "Wisdom", "steps cut from big quests"],
  ["cha", "Charisma", "calls, messages, family"],
];

export default async function HeroPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await heroByToken(token);
  if (!p) notFound();
  const { level, into, need } = xpIntoLevel(p.xp);
  const st = stats(p);
  const light = hearthlight(p);
  const home = light.open[light.open.length - 1];
  const name = p.name || "Nameless Hero";
  const number = (process.env.NEXT_PUBLIC_LINQ_NUMBER || "").replace(/[^\d+]/g, "");
  const now = Date.now();
  const traps = (p.reminders ?? []).filter((r) => Date.parse(r.at) > now);
  const bag = ITEMS.filter((it) => (p.bag?.[it.id] ?? 0) > 0);
  const gear = worn(p);

  return (
    <main className="realm">
      <header className="realm-hero" style={{ backgroundImage: `url(${art(home.art)})` }}>
        <div className="realm-hero-fade" />
        <div className="realm-hero-text">
          <p className="kicker">The realm of</p>
          <h1>{name}</h1>
          <p className="realm-where">Now in {home.name} · Lv {level} {title(level)}</p>
        </div>
      </header>

      <section className="sheet">
        <div className="portrait-card">
          <img src={art(heroArt(level))} alt={`${name}, ${title(level)}`} className="portrait" />
          <div className="portrait-name">{name}</div>
          <div className="portrait-title">Level {level} · {title(level)}</div>
          <div className="meter" aria-label={`XP ${into} of ${need}`}><span style={{ width: `${Math.round((into / need) * 100)}%` }} /></div>
          <div className="meter-label">XP {into} / {need}</div>
          <div className="trio">
            <div><b>{p.slain}</b><span>slain</span></div>
            <div><b>{p.streak}</b><span>day streak</span></div>
            <div><b>{p.gold ?? 0}</b><span>gold</span></div>
          </div>
        </div>

        <div className="panel">
          <h2>Attributes</h2>
          <p className="panel-sub">Every attribute starts at 8 and grows only with real wins.</p>
          <div className="stats">
            {STAT_INFO.map(([k, label, what]) => {
              const v = st[k as keyof typeof st];
              return (
                <div key={k} className="stat">
                  <div className="stat-top"><span className="stat-key">{k.toUpperCase()}</span><span className="stat-label">{label}</span><span className="stat-val">{v}</span></div>
                  <div className="meter thin"><span style={{ width: `${Math.round(((v - 8) / 12) * 100)}%` }} /></div>
                  <div className="stat-what">{what}</div>
                </div>
              );
            })}
          </div>

          <h2 className="mt">Equipment</h2>
          <div className="slots">
            {SLOTS.map((s) => {
              const id = p.gear?.[s];
              const g = id ? GEAR[id] : undefined;
              return (
                <div key={s} className={g ? "slot on" : "slot"}>
                  <div className="slot-icon"><Icon name={SLOT_ICON[s]} size={26} /></div>
                  <div className="slot-name">{g ? g.name : SLOT_LABEL[s]}</div>
                  <div className="slot-bonus">{g ? `${g.stat.toUpperCase()} +${g.bonus}` : "empty"}</div>
                </div>
              );
            })}
          </div>
          {gear.length === 0 && <p className="panel-sub">Defeated monsters sometimes drop their gear.</p>}
        </div>
      </section>

      <section className="panel wide">
        <h2>Quest board</h2>
        <p className="panel-sub">{p.monsters.length ? "Monsters waiting in your world. Finish one, then text the line." : "The board is clear. Text the line your next quests."}</p>
        <div className="monsters">
          {p.monsters.map((m) => (
            <div key={m.id} className="monster">
              <img src={art(monsterArt(m.name))} alt={m.name} />
              <div className="monster-name">{m.name}</div>
              <div className="monster-task">“{m.task}”</div>
              <div className="pips">{Array.from({ length: Math.max(m.level, 5) }, (_, i) => <i key={i} className={i < m.level ? "on" : ""} />)}</div>
              <div className="monster-line">{monsterLine(m)}</div>
              {m.steps?.length ? (
                <ol className="heads">
                  {m.steps.map((s, i) => <li key={i} className={i < (m.cut ?? 0) ? "cut" : ""}>{s}</li>)}
                </ol>
              ) : null}
            </div>
          ))}
        </div>
        {traps.length > 0 && (
          <div className="traps">
            <h3>Traps set</h3>
            {traps.map((r) => <div key={r.id} className="icon-row"><Icon name={r.kind === "focus" ? "potion" : "trap"} size={15} /> {r.kind === "focus" ? "Focus Potion" : r.label} · {new Date(r.at).toLocaleString("en-US", { timeZone: p.tz, weekday: "short", hour: "numeric", minute: "2-digit" })}</div>)}
          </div>
        )}
        {bag.length > 0 && (
          <div className="traps">
            <h3>Pack</h3>
            {bag.map((it) => <div key={it.id} className="icon-row"><Icon name={ITEM_ICON[it.id] ?? "pouch"} size={15} /> {it.name} ×{p.bag![it.id]}</div>)}
          </div>
        )}
      </section>

      <section className="panel wide">
        <h2>The realm</h2>
        <p className="panel-sub">Hearthlight sent home: <b>{light.total}</b>. {light.next ? `${light.next.name} opens at level ${light.next.level}.` : "Every region is open. Legend."}</p>
        <div className="regions">
          {REGIONS.map((r) => {
            const open = r.level <= level;
            return (
              <div key={r.art} className={open ? "region" : "region locked"}>
                <img src={art(r.art)} alt={r.name} />
                <div className="region-text">
                  <div className="region-name">{r.name}</div>
                  <div className="region-line">{open ? r.line : `Opens at level ${r.level}`}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="realm-foot">
        <p>This page only shows your realm. To change it, finish something real and text the line.</p>
        {number ? <a className="cta" href={`sms:${number}?&body=status`}><Icon name="letter" size={16} /> Text the line</a> : null}
      </footer>
    </main>
  );
}
