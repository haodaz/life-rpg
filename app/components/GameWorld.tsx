"use client";
// The site IS the game: a walkable tavern and village square. Pages from before (the Keeper's prologue,
// the bestiary, the realm, the try-it table, the live feed) open as panels when you walk up to things.
import { useEffect, useRef, useState } from "react";
import type { SpaceId, World } from "@/lib/world3d/engine";
import Panel from "./Panel";

const NEXT: Record<string, string> = {
  start: "Talk to the Keeper behind the counter",
  keeper: "Text START from your phone, or look around",
  done: "Explore Hearthmoor: the gate, the posters, the well",
};

export default function GameWorld({ sms }: { sms: string | null }) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [space, setSpace] = useState<SpaceId>("tavern");
  const [step, setStep] = useState<"start" | "keeper" | "done">("start");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    let w: World | null = null;
    import("@/lib/world3d/engine").then(({ World }) => {
      if (!alive || !host.current) return;
      w = new World(host.current, {
        onHover: (label, x, y) => setHover(label ? { label, x, y } : null),
        onInteract: (id) => {
          if (id === "door") { w!.go("square", "door"); setSpace("square"); setStep((s) => (s === "start" ? s : "done")); return; }
          if (id === "tavern") { w!.go("tavern", "door"); setSpace("tavern"); return; }
          setOpen(id === "merchant" ? "merchant-talk" : id);
        },
      });
      world.current = w;
      setReady(true);
    });
    return () => { alive = false; w?.dispose(); };
  }, []);

  useEffect(() => { if (world.current) world.current.paused = !!open; }, [open]);

  const close = () => {
    if (open === "keeper") setStep((s) => (s === "start" ? "keeper" : s));
    setOpen(null);
  };
  const travel = (to: SpaceId) => { world.current?.go(to); setSpace(to); setOpen(null); };

  return (
    <div className="game">
      <div className="game-canvas" ref={host} />
      {!ready && <div className="game-loading">Lighting the hearth…</div>}

      <header className="hud-top">
        <div className="hud-brand">
          <b>Life RPG</b>
          <span>{space === "tavern" ? "The Sleeping Dragon · tavern" : "Hearthmoor · village square"}</span>
        </div>
        <div className="hud-next">
          <span className="hud-next-k">NEXT</span>
          <span>{NEXT[step]}</span>
        </div>
        {sms ? <a className="cta small" href={sms}>💬 Text START</a> : <span className="cta small cta-off">Soon</span>}
      </header>

      {hover && !open && <div className="hover-tag" style={{ left: hover.x, top: hover.y }}>{hover.label}</div>}

      <nav className="hud-bottom">
        <button className={space === "tavern" ? "on" : ""} onClick={() => travel("tavern")}>🍺 Tavern</button>
        <button className={space === "square" ? "on" : ""} onClick={() => travel("square")}>🏘️ Hearthmoor</button>
        <button onClick={() => setOpen("keeper")}>🏮 Story</button>
        <button onClick={() => setOpen("guide")}>📜 Guide</button>
      </nav>
      <p className="hud-hint">Tap the floor to walk · tap people and things</p>

      {open && <Panel id={open} sms={sms} onClose={close} onOpen={setOpen} />}
    </div>
  );
}
