"use client";
// Create your hero: one large pixel standee in the middle of the realm, the peoples of the realm as medallions at
// the side, colour choices on the right, the six attributes below and Continue at the corner. Standees are
// palette-locked pixel art (scripts/pixelize_hero.mjs), so each part is recoloured here by exact colour match.
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { HERO_RAMPS, SWATCHES, type Part } from "@/lib/heroPalette";

import { DEFAULT_STYLE, RACES, type HeroStyle, type Race, type RaceId } from "@/lib/heroes";
export { DEFAULT_STYLE, type HeroStyle, type RaceId };

const PART_LABEL: Record<Part, string> = { hair: "Hair", tunic: "Tunic", cloak: "Cloak", fur: "Fur", scale: "Scales" };
const STAT_ROW: [string, string][] = [["STR", "heavy quests"], ["DEX", "chores"], ["CON", "streaks, sleep"], ["INT", "study, bills"], ["WIS", "steps cut"], ["CHA", "calls, family"]];
const ALL_PARTS: Part[] = ["hair", "tunic", "cloak", "fur", "scale"];

/** The second human build starts with ember-red hair, as drawn. */
const startFor = (race: RaceId, body: number): HeroStyle => ({ ...DEFAULT_STYLE, race, body, hair: race === "human" && body === 1 ? 3 : 0 });

const hex = (h: string) => parseInt(h.slice(1), 16);
const images = new Map<string, Promise<HTMLImageElement>>();
const load = (name: string) => {
  let p = images.get(name);
  if (!p) { p = new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.src = `/heroes/${name}.png`; }); images.set(name, p); }
  return p;
};

/** Paint a standee in a style: its swappable ramps recoloured by exact colour match, at native pixel size. */
export async function paintStandee(style: HeroStyle): Promise<HTMLCanvasElement> {
  const race = RACES.find((r) => r.id === style.race) ?? RACES[0];
  const img = await load(race.bodies[Math.min(style.body, race.bodies.length - 1)]);
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  const map = new Map<number, number>();
  for (const part of ALL_PARTS) {
    const from = HERO_RAMPS[part], to = SWATCHES[part][style[part]]?.ramp ?? from;
    from.forEach((f, i) => map.set(hex(f), hex(to[i] ?? f)));
  }
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const t = map.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
    if (t !== undefined) { px[i] = t >> 16; px[i + 1] = (t >> 8) & 255; px[i + 2] = t & 255; }
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** A standee repainted in a style (null while it loads). */
export function useStandee(style: HeroStyle) {
  const [cv, setCv] = useState<HTMLCanvasElement | null>(null);
  const k = JSON.stringify(style);
  useEffect(() => {
    let alive = true;
    paintStandee(style).then((c) => { if (alive) setCv(c); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return cv;
}

/** The standee on screen; `face` draws only the head (a square from the top) for medallions. */
export function Standee({ canvas, className, face }: { canvas: HTMLCanvasElement | null; className: string; face?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !canvas) return;
    const s = canvas.width, hh = face ? Math.round(s * 0.92) : canvas.height, ox = face ? Math.round(s * 0.04) : 0;
    el.width = face ? Math.round(s * 0.92) : s; el.height = hh;
    const c = el.getContext("2d")!;
    c.clearRect(0, 0, el.width, el.height);
    c.drawImage(canvas, ox, 0, el.width, hh, 0, 0, el.width, hh);
  });
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

function RaceMedal({ race, on, locked, pick }: { race: Race; on: boolean; locked: boolean; pick: () => void }) {
  const cv = useStandee(startFor(race.id, 0));
  return (
    <button className={`cc-race${on ? " on" : ""}${locked ? " locked" : ""}`} onClick={pick} aria-pressed={on} aria-disabled={locked}>
      <Standee canvas={cv} className="cc-race-face" face />
      <span>{locked ? <Icon name="lock" size={13} /> : null} {race.name}</span>
    </button>
  );
}

function BuildMedal({ style, body, label, on, pick }: { style: HeroStyle; body: number; label?: string; on: boolean; pick: () => void }) {
  // other builds preview in the colours already chosen, so switching kin keeps your fur and cloak
  const cv = useStandee({ ...style, body });
  return (
    <button className={on ? "cc-build on" : "cc-build"} onClick={pick} aria-label={label ?? `Build ${body + 1}`}>
      <Standee canvas={cv} className="cc-build-face" face />
      {label ? <span>{label}</span> : null}
    </button>
  );
}

/**
 * `raceLocked`: your people are chosen once, at the start. Afterwards the wardrobe mirror only changes colours;
 * a Mirror of Rebirth (bought from the merchant by text) opens the choice again for a day.
 */
export default function CharacterCreate({ initial, onDone, raceLocked = false, sms = null }: { initial?: Partial<HeroStyle> | null; onDone: (s: HeroStyle) => void; raceLocked?: boolean; sms?: string | null }) {
  const [note, setNote] = useState(false);
  const [style, setStyle] = useState<HeroStyle>(() => {
    const s = { ...DEFAULT_STYLE, ...(initial ?? {}) };
    return RACES.some((r) => r.id === s.race) ? s : DEFAULT_STYLE;
  });
  const standee = useStandee(style);
  const race = RACES.find((r) => r.id === style.race) ?? RACES[0];

  // A stranger's first screen: say what this is and keep the real game (Text START) above the fold.
  const intro = !raceLocked;
  return (
    <>
    {intro && (
      <div className="cc-intro">
        <span className="cc-intro-t"><b>Life RPG</b><span className="cc-intro-long"> · an iMessage game where your real to-dos are the monsters. Make your hero, or text START now.</span><span className="cc-intro-short"> · your to-dos are the monsters, by iMessage</span></span>
        {sms ? <a className="cta small cc-intro-go" href={sms}><Icon name="letter" size={15} /><span>Text START</span></a> : null}
      </div>
    )}
    <div className={intro ? "cc with-intro" : "cc"}>
      <div className="cc-bg" />
      <div className="cc-glow" />

      <header className="cc-head">
        <p className="kicker">{raceLocked ? "The wardrobe mirror" : "You wake in your room above the Sleeping Dragon"}</p>
        <h2>{raceLocked ? "Change your colours" : "Who looks back from the mirror?"}</h2>
      </header>

      <nav className="cc-races" aria-label="People of the realm">
        {RACES.map((r) => {
          const locked = raceLocked && r.id !== style.race;
          return <RaceMedal key={r.id} race={r} on={r.id === style.race} locked={locked} pick={() => (locked ? setNote(true) : r.id !== style.race && setStyle(startFor(r.id, 0)))} />;
        })}
        {raceLocked && note ? <p className="cc-note">Your people were chosen when you first woke. A Mirror of Rebirth from the merchant (50 gold, by text) lets you choose again for a day.</p> : null}
      </nav>

      <Standee canvas={standee} className="cc-hero" />

      <aside className="cc-opts">
        {race.bodies.length > 1 && (
          <div className="cc-opt cc-buildopt">
            <b>{race.kin ? "Kin" : "Build"} {race.kin ? <em>{race.kin[style.body]}</em> : null}</b>
            <div className="cc-builds">
              {race.bodies.map((_, b) => <BuildMedal key={b} style={style} body={b} label={race.kin?.[b]} on={style.body === b} pick={() => setStyle((st) => (race.kin ? { ...st, body: b } : b === st.body ? st : startFor(st.race, b)))} />)}
            </div>
          </div>
        )}
        {race.parts.map((part) => (
          <div key={part} className="cc-opt">
            <b>{PART_LABEL[part]} <em>{SWATCHES[part][style[part]]?.name}</em></b>
            <div className="cc-swatches">
              {SWATCHES[part].map((s, i) => (
                <button key={s.name} className={style[part] === i ? "cc-sw on" : "cc-sw"} style={{ background: `linear-gradient(135deg, ${s.ramp[4]} 0 45%, ${s.ramp[2]} 45% 100%)` }} onClick={() => setStyle((st) => ({ ...st, [part]: i }))} aria-label={`${PART_LABEL[part]}: ${s.name}`} />
              ))}
            </div>
          </div>
        ))}
      </aside>

      <footer className="cc-foot">
        <div className="cc-stats">
          {STAT_ROW.map(([k, from]) => (
            <div key={k} className={race.calling === k ? "cc-stat calling" : "cc-stat"}><span className="cc-gem">8</span><b>{k}</b><em>{race.calling === k ? "their calling" : from}</em></div>
          ))}
        </div>
        <p className="cc-lore"><b>{race.name}.</b> {race.line} Every attribute starts at 8 and grows only with what you finish in real life.</p>
        <button className="cc-go" onClick={() => onDone(style)}>Continue <Icon name="arrow" size={18} /></button>
      </footer>
    </div>
    </>
  );
}
