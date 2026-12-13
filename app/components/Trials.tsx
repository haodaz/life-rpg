"use client";
// The Ember Trials on screen: your hero (the pixel standee you made) fights a voxel monster on a 3D stage under
// the Realm Gate (lib/world3d/battle.ts); lunges, hits and falls play out there, the numbers float above them.
// Six moves, one per attribute; your real attributes decide how hard each one lands. Runs per day come from
// real wins, so the only way to get more tries is to finish something out there.
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { DEFAULT_STYLE, useStandee, type HeroStyle } from "./CharacterCreate";
import { act, chargesFor, choose, FLOORS, MOVES, start, type Run, type Stats } from "@/lib/trials";
import { art } from "@/lib/world";
import type { BattleStage, StageEvent } from "@/lib/world3d/battle";
import type { IconName } from "@/lib/icons";

const MOVE_ICON: Record<string, IconName> = { str: "sword", dex: "arrow", con: "shield", int: "book", wis: "lantern", cha: "flame" };
const KEY = "lrpg-trials";
const today = () => new Date().toLocaleDateString("en-CA");

function usedToday(): number {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v.day === today() ? v.used ?? 0 : 0; } catch { return 0; }
}
function spend() {
  try { localStorage.setItem(KEY, JSON.stringify({ day: today(), used: usedToday() + 1 })); } catch {}
}

export default function Trials({ stats, winsToday, onClose }: { stats: Stats; winsToday: number | null; onClose: () => void }) {
  const [style] = useState<HeroStyle>(() => { try { return { ...DEFAULT_STYLE, ...JSON.parse(localStorage.getItem("lrpg-style") || "{}") }; } catch { return DEFAULT_STYLE; } });
  const hero = useStandee(style);
  const [run, setRun] = useState<Run | null>(null);
  const [left, setLeft] = useState(0);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string; kind: "hit" | "hurt" | "heal" | "crit" }[]>([]);
  const stageEl = useRef<HTMLDivElement>(null);
  const stage = useRef<BattleStage | null>(null);
  const heroRef = useRef(hero);
  heroRef.current = hero;
  const charges = chargesFor(winsToday);

  // the 3D stage lives for as long as this screen is open
  useEffect(() => {
    let alive = true;
    import("@/lib/world3d/battle").then(({ BattleStage }) => {
      if (!alive || !stageEl.current) return;
      stage.current = new BattleStage(stageEl.current);
      stage.current.setHero(heroRef.current);
      stage.current.setFoe("dragon");
    });
    return () => { alive = false; stage.current?.dispose(); stage.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { stage.current?.setHero(hero); }, [hero]);
  useEffect(() => { if (run && run.state !== "won") stage.current?.setFoe(run.foe.kind); }, [run?.foe.kind, run?.floor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setLeft(Math.max(0, charges - usedToday())); }, [charges]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const begin = () => {
    if (left <= 0) return;
    spend(); setLeft((n) => n - 1);
    setRun(start(stats, Math.floor(Math.random() * 2 ** 31)));
  };
  const move = (m: (typeof MOVES)[number]["stat"]) => {
    if (!run) return;
    const next = act(run, m);
    setRun(next);
    const st = stage.current;
    if (!st) return;
    const dealt = run.foe.hp - Math.max(0, next.foe.hp), taken = run.hp - next.hp;
    const pop = (who: "hero" | "foe", text: string, kind: "hit" | "hurt" | "heal" | "crit", delay: number) => setTimeout(() => {
      const at = st.screenOf(who), id = Math.random();
      setPops((p) => [...p, { id, x: at.x, y: at.y, text, kind }]);
      setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 950);
    }, delay);
    const play = (e: StageEvent, delay: number) => setTimeout(() => st.play(e), delay);
    if (m === "con") play({ type: "guard" }, 0);
    if (dealt > 0) {
      const crit = dealt >= 12;
      play({ type: "heroStrike", crit }, 0);
      pop("foe", `-${dealt}`, crit ? "crit" : "hit", 200);
      if (next.foe.hp <= 0) play({ type: "foeDown" }, 520);
    }
    if (taken > 0) { play({ type: "foeStrike" }, dealt > 0 ? 600 : 150); pop("hero", `-${taken}`, "hurt", dealt > 0 ? 800 : 350); }
    if (taken < 0) { play({ type: "heal" }, 200); pop("hero", `+${-taken}`, "heal", 300); }
    if (next.state === "lost") play({ type: "heroDown" }, 1100);
  };


  return (
    <div className="tr">
      <div className="tr-bg" style={{ backgroundImage: `url(${art("region-1")})` }} />
      <div className="tr-veil" />
      <button className="tk-skip" onClick={onClose}>Leave</button>

      <header className="tr-head">
        <p className="kicker">Under the Realm Gate</p>
        <h2>The Ember Trials</h2>
        {run ? <p className="tr-floor">Floor {run.floor} of {FLOORS}{run.taken.length ? ` · ${run.taken.join(", ")}` : ""}</p> : null}
      </header>

      {/* the fight itself, on a voxel stage: the foe on the left, your hero on the right */}
      <div className="tr-stage" ref={stageEl} aria-label={run ? `${run.foe.name} against your hero` : "The Deadline Dragon waits under the gate"} />
      {pops.map((p) => <span key={p.id} className={`tr-pop ${p.kind}`} style={{ left: p.x, top: p.y }}>{p.text}</span>)}
      {run ? (
        <div className="tr-hud">
          <Bar now={run.foe.hp} max={run.foe.max} label={run.foe.name} foe />
          <Bar now={run.hp} max={run.max} label="You" />
        </div>
      ) : null}

      <section className="tr-panel">
        {!run && (
          <div className="tr-intro">
            <p>Five floors of monsters, the Deadline Dragon at the bottom. You fight with the attributes you earned in real life{winsToday === null ? " (a visitor practises with 8 in each)" : ""}.</p>
            <p className="tr-charges"><Icon name="flame" size={16} /> {left} {left === 1 ? "run" : "runs"} left today. {winsToday === null ? "Text the line to earn your own." : "Each real win today adds one."}</p>
            <button className="cta" onClick={begin} disabled={left <= 0}><Icon name="sword" size={18} /> {left > 0 ? "Descend" : "Come back after a real win"}</button>
          </div>
        )}

        {run && run.state === "fight" && (
          <>
            <ol className="tr-log">{run.log.slice(-3).map((l, i) => <li key={`${run.log.length}-${i}`}>{l}</li>)}</ol>
            <div className="tr-moves">
              {MOVES.map((m) => (
                <button key={m.stat} className={run.focus && (m.stat === "str" || m.stat === "dex") ? "tr-move lit" : "tr-move"} onClick={() => move(m.stat)}>
                  <Icon name={MOVE_ICON[m.stat]} size={22} />
                  <b>{m.name}</b>
                  <em>{m.stat.toUpperCase()} {run.stats[m.stat]} · {m.what}</em>
                </button>
              ))}
            </div>
          </>
        )}

        {run && run.state === "boon" && (
          <>
            <ol className="tr-log">{run.log.slice(-2).map((l, i) => <li key={i}>{l}</li>)}</ol>
            <p className="tr-pick">Take one gift down with you:</p>
            <div className="tr-boons">
              {run.boons.map((b) => (
                <button key={b.id} className="tr-boon" onClick={() => setRun(choose(run, b.id))}>
                  <b>{b.name}</b><em>{b.text}</em>
                </button>
              ))}
            </div>
          </>
        )}

        {run && (run.state === "won" || run.state === "lost") && (
          <div className="tr-intro">
            <h3>{run.state === "won" ? "The trials are cleared" : `Fallen on floor ${run.floor}`}</h3>
            <p>{run.state === "won" ? "The gate glows gold for you. Out there, the real monsters are still waiting." : "The embers carry you home. Every real deed you finish makes the next descent stronger."}</p>
            <p className="tr-charges"><Icon name="flame" size={16} /> {left} {left === 1 ? "run" : "runs"} left today.</p>
            <div className="tr-end">
              <button className="cta" onClick={begin} disabled={left <= 0}>{left > 0 ? "Descend again" : "No runs left today"}</button>
              <button className="link-btn" onClick={onClose}>Back to Hearthmoor</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Bar({ now, max, label, foe }: { now: number; max: number; label: string; foe?: boolean }) {
  return (
    <div className={foe ? "tr-bar foe" : "tr-bar"}>
      <span>{label}</span>
      <i><s style={{ width: `${Math.max(0, (now / max) * 100)}%` }} /></i>
      <em>{now} / {max}</em>
    </div>
  );
}
