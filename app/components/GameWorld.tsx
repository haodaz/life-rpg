"use client";
// The site IS the game: a walkable tavern and village square. A four-step first visit leads the way
// (Keeper → quest board → Realm Gate → your phone); everything else opens when you walk up to it.
import { useCallback, useEffect, useRef, useState } from "react";
import type { HeroKind, SpaceId, World } from "@/lib/world3d/engine";
import Panel from "./Panel";
import Talk from "./Talk";
import { art } from "@/lib/world";

type StepId = "keeper" | "board" | "gate" | "start";
const STEPS: { id: StepId; text: string; where: SpaceId }[] = [
  { id: "keeper", text: "Talk to the Keeper by the counter", where: "tavern" },
  { id: "board", text: "Read the quest board", where: "tavern" },
  { id: "gate", text: "Step outside to the Realm Gate", where: "square" },
  { id: "start", text: "Take your first quest by text", where: "square" },
];
const KEY = "lrpg-guide";

export default function GameWorld({ sms }: { sms: string | null }) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [space, setSpace] = useState<SpaceId>("tavern");
  const [done, setDone] = useState<StepId[]>([]);
  const [ready, setReady] = useState(false);
  const [call, setCall] = useState<{ x: number; y: number } | null>(null);
  const [finale, setFinale] = useState(false);
  const doneRef = useRef<StepId[]>([]);
  const [hero, setHeroKind] = useState<HeroKind>("hero_m");

  const current = STEPS.find((s) => !done.includes(s.id)) ?? null;

  const mark = useCallback((id: StepId) => {
    setDone((d) => {
      if (d.includes(id)) return d;
      const n = [...d, id];
      doneRef.current = n;
      try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {}
      return n;
    });
  }, []);

  useEffect(() => {
    let alive = true;
    let w: World | null = null;
    let first = true;
    try { const saved = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(saved)) { setDone(saved); doneRef.current = saved; first = saved.length === 0; } } catch {}
    import("@/lib/world3d/engine").then(({ World }) => {
      if (!alive || !host.current) return;
      w = new World(host.current, {
        onHover: (label, x, y) => setHover(label ? { label, x, y } : null),
        onInteract: (id) => {
          setCall(null);
          if (id === "door") { w!.go("square", "door"); setSpace("square"); return; }
          if (id === "tavern") { w!.go("tavern", "door"); setSpace("tavern"); return; }
          if (id === "board") mark("board");
          if (id === "gate") mark("gate");
          setOpen(id === "merchant" ? "merchant-talk" : id);
        },
      });
      world.current = w;
      try { const k = localStorage.getItem("lrpg-hero"); if (k === "hero_f" || k === "hero_m") { w.setHero(k); setHeroKind(k); } } catch {}
      setReady(true);
      if (first) {
        w.intro();
        // The Keeper calls out once the camera settles.
        setTimeout(() => { if (alive && !doneRef.current.includes("keeper")) setCall(w!.screenOf("keeper")); }, 2300);
      }
    });
    return () => { alive = false; w?.dispose(); };
  }, [mark]);

  // keep the call-out bubble over the Keeper while the camera moves
  useEffect(() => {
    if (!call) return;
    const t = setInterval(() => { const p = world.current?.screenOf("keeper"); if (p) setCall(p); }, 120);
    return () => clearInterval(t);
  }, [call]);

  // point the guide at the current step (or the door between spaces)
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    if (!current || current.id === "start") { w.setGuide(null); return; }
    w.setGuide(current.where === space ? current.id : space === "tavern" ? "door" : "tavern");
  }, [current, space, ready]);

  useEffect(() => { if (world.current) world.current.paused = !!open || finale; }, [open, finale]);

  const close = () => {
    const was = open;
    setOpen(null);
    if (was === "keeper") mark("keeper");
    if (was === "gate" && !doneRef.current.includes("start")) setTimeout(() => setFinale(true), 350);
  };
  const travel = (to: SpaceId) => { world.current?.go(to); setSpace(to); setOpen(null); };
  const lead = () => {
    const w = world.current;
    if (!w || !current) return;
    if (current.id === "start") return setFinale(true);
    if (current.where === space) w.walkToSpot(current.id);
    else w.walkToSpot(space === "tavern" ? "door" : "tavern");
  };
  const swapHero = () => {
    const k: HeroKind = hero === "hero_m" ? "hero_f" : "hero_m";
    world.current?.setHero(k);
    setHeroKind(k);
    try { localStorage.setItem("lrpg-hero", k); } catch {}
  };
  const skipGuide = () => { (["keeper", "board", "gate", "start"] as StepId[]).forEach(mark); setCall(null); };

  return (
    <div className="game">
      <div className="game-canvas" ref={host} />
      {!ready && <div className="game-loading">Lighting the hearth…</div>}

      <header className="hud-top">
        <div className="hud-brand">
          <b>Life RPG</b>
          <span>{space === "tavern" ? "The Sleeping Dragon · tavern" : "Hearthmoor · village square"}</span>
        </div>
        {current ? (
          <div className="hud-next">
            <span className="hud-next-k">NEXT · {STEPS.indexOf(current) + 1}/{STEPS.length}</span>
            <span className="hud-next-t">{current.text}</span>
            <span className="dots">{STEPS.map((s) => <i key={s.id} className={done.includes(s.id) ? "on" : s.id === current.id ? "now" : ""} />)}</span>
            <button className="go" onClick={lead}>{current.id === "start" ? "Begin ▸" : "Lead me ▸"}</button>
            <button className="skip" onClick={skipGuide} aria-label="Skip the guide">✕</button>
          </div>
        ) : (
          <div className="hud-next free"><span className="hud-next-k">FREE ROAM</span><span className="hud-next-t">The real quests are in your Messages.</span></div>
        )}
        {sms ? <a className="cta small" href={sms}>💬 Text START</a> : <span className="cta small cta-off">Soon</span>}
      </header>

      {call && !open && (
        <div className="call" style={{ left: call.x, top: call.y }} onClick={() => world.current?.walkToSpot("keeper")}>
          Traveler! Over here, by the counter.
        </div>
      )}
      {hover && !open && <div className="hover-tag" style={{ left: hover.x, top: hover.y }}>{hover.label}</div>}

      <nav className="hud-bottom">
        <button className={space === "tavern" ? "on" : ""} onClick={() => travel("tavern")}>🍺 Tavern</button>
        <button className={space === "square" ? "on" : ""} onClick={() => travel("square")}>🏘️ Hearthmoor</button>
        <button onClick={swapHero} title="Switch hero">{hero === "hero_m" ? "🗡️ Hero ⇄ Heroine" : "🗡️ Heroine ⇄ Hero"}</button>
        <button onClick={() => setOpen("keeper")}>🏮 Story</button>
        <button onClick={() => setOpen("guide")}>📜 Guide</button>
      </nav>
      <p className="hud-hint">Tap the floor to walk · tap people and things</p>

      {open && <Panel id={open} sms={sms} onClose={close} onOpen={setOpen} />}
      {finale && (
        <Talk
          bg={art("region-1")}
          onClose={() => { setFinale(false); mark("start"); }}
          lines={[
            { who: "Your hero", color: "#b0322a", text: "That's the realm. The monsters, though, live in your world: the laundry, the form, the call you keep putting off." },
            { who: "Your hero", color: "#b0322a", art: art("hero-phone"), text: "Here. Text START, tell me today's quests, and I'll be with you until every one of them falls." },
          ]}
          end={
            <>
              {sms ? <a className="cta" href={sms} onClick={() => mark("start")}>💬 Text START</a> : null}
              <button className="link-btn" onClick={() => { setFinale(false); mark("start"); }}>Keep exploring</button>
            </>
          }
        />
      )}
    </div>
  );
}
