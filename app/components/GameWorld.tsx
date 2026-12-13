"use client";
// The site IS the game. You wake in your own room upstairs at the Sleeping Dragon, choose your look, go down,
// and a five-step first visit leads the way (downstairs → Keeper → quest board → Realm Gate → your phone).
// A private profile link (/?h=<token>, texted by the line) opens the world in that hero's room, with their
// trophies and gear. Everything else opens when you walk up to it.
import { useCallback, useEffect, useRef, useState } from "react";
import type { HeroKind, SpaceId, World } from "@/lib/world3d/engine";
import Panel from "./Panel";
import Talk from "./Talk";
import Icon from "./Icon";
import CharacterCreate, { DEFAULT_STYLE, paintStandee, type HeroStyle } from "./CharacterCreate";
import { lookWords } from "@/lib/heroes";
import { art, lookPortrait, type PublicHero } from "@/lib/world";

type StepId = "downstairs" | "keeper" | "board" | "gate" | "start";
const STEPS: { id: StepId; text: string; where: SpaceId }[] = [
  { id: "downstairs", text: "Head downstairs to the tavern", where: "home" },
  { id: "keeper", text: "Talk to the Keeper by the counter", where: "tavern" },
  { id: "board", text: "Read the quest board", where: "tavern" },
  { id: "gate", text: "Step outside to the Realm Gate", where: "square" },
  { id: "start", text: "Take your first quest by text", where: "square" },
];
const KEY = "lrpg-guide";
const PLACE: Record<SpaceId, string> = { home: "Your room · upstairs", tavern: "The Sleeping Dragon · tavern", square: "Hearthmoor · village square" };

/** The look saved by the mirror, or null before the first visit. */
function readStyle(): HeroStyle | null {
  try { const v = JSON.parse(localStorage.getItem("lrpg-style") || "null"); return v && v.race ? { ...DEFAULT_STYLE, ...v } : null; } catch { return null; }
}

/** Where to point to get from `here` toward a step that happens in `there`. */
function wayTo(here: SpaceId, there: SpaceId, id: string): string {
  if (here === there) return id;
  if (here === "home") return "downstairs";
  if (here === "tavern") return there === "home" ? "stairs" : "door";
  return "tavern"; // from the square, everything else is inside
}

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
  const [fade, setFade] = useState<string | null>(null);
  const [hero, setHeroKind] = useState<HeroKind>("hero_m");
  const [picking, setPicking] = useState(false);
  const [profile, setProfile] = useState<PublicHero | null>(null);
  const [nudge, setNudge] = useState(false);
  const [wear, setWear] = useState<string | null>(null); // look words to text after the mirror
  const doneRef = useRef<StepId[]>([]);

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
    let fresh = true;
    try { const saved = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(saved)) { setDone(saved); doneRef.current = saved; fresh = saved.length === 0; } } catch {}
    const token = new URLSearchParams(window.location.search).get("h");
    import("@/lib/world3d/engine").then(async ({ World }) => {
      if (!alive || !host.current) return;
      w = new World(host.current, {
        onHover: (label, x, y) => setHover(label ? { label, x, y } : null),
        onInteract: (id) => {
          setCall(null);
          // Going through a door or up the stairs: the light swells, the place changes, then it settles.
          const through = (to: SpaceId, from: string, text: string) => {
            setFade(text);
            setTimeout(() => { w!.go(to, from); setSpace(to); }, 450);
            setTimeout(() => setFade(null), 1300);
          };
          if (id === "downstairs") {
            const firstTime = !doneRef.current.includes("downstairs");
            mark("downstairs");
            through("tavern", "stairs", "Down the creaking stairs, into the warmth of the tavern.");
            // the Keeper notices you the first time you come down
            if (firstTime && !doneRef.current.includes("keeper")) setTimeout(() => setCall(w!.screenOf("keeper")), 1500);
            return;
          }
          if (id === "stairs") return through("home", "stairs", "Up the stairs to your room.");
          if (id === "door") return through("square", "door", "You step out into the morning light of Hearthmoor.");
          if (id === "tavern") return through("tavern", "door", "Warmth, woodsmoke, the crackle of the hearth.");
          if (id === "wardrobe") return setPicking(true);
          if (id === "board") mark("board");
          if (id === "gate") mark("gate");
          setOpen(id === "merchant" ? "merchant-talk" : id);
        },
      });
      world.current = w;
      let look: HeroKind | null = null;
      let profileStyle: HeroStyle | null = null; // a hero's own link wears the look saved by text
      try { const k = localStorage.getItem("lrpg-hero"); if (k === "hero_f" || k === "hero_m") look = k; } catch {}
      if (token) {
        // A hero's own link: their room, their look, their trophies.
        const res = await fetch(`/api/hero/${encodeURIComponent(token)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        if (res && alive) {
          setProfile(res);
          if (res.style) profileStyle = { ...DEFAULT_STYLE, ...res.style };
          if (res.pet && res.pet.wins > 0) w.setPet(true); // hatched hearthlings follow their hero
          w.setProfile(res);
          look = res.look;
          mark("downstairs");
        }
      }
      if (look) { w.setHero(look); setHeroKind(look); }
      // walk the world as the hero made in the mirror
      const saved = profileStyle ?? readStyle();
      if (saved) paintStandee(saved).then((cv) => { if (alive) w?.setHeroCanvas(cv); });
      if (token || fresh) { w.go("home"); setSpace("home"); w.intro(); }
      if (!look) setPicking(true); // first visit: choose a look before anything else
      // a shared link may open one screen straight away (/?open=trials, board or table)
      const direct = new URLSearchParams(window.location.search).get("open");
      if (direct && ["trials", "board", "table", "desk"].includes(direct) && look) setOpen(direct);
      setReady(true);
    });
    return () => { alive = false; w?.dispose(); };
  }, [mark]);

  // keep the call-out bubble over the Keeper while the camera moves
  useEffect(() => {
    if (!call) return;
    const t = setInterval(() => { const p = world.current?.screenOf("keeper"); if (p) setCall(p); else setCall(null); }, 120);
    return () => clearInterval(t);
  }, [call]);

  // point the guide at the current step (or the way there)
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    if (!current || current.id === "start") { w.setGuide(null); return; }
    w.setGuide(wayTo(space, current.where, current.id));
  }, [current, space, ready]);

  useEffect(() => { if (world.current) world.current.paused = !!open || finale || picking; }, [open, finale, picking]);

  const close = () => {
    const was = open;
    setOpen(null);
    if (was === "keeper") mark("keeper");
    if (was === "gate" && !doneRef.current.includes("start")) setTimeout(() => setFinale(true), 350);
  };
  const travel = (to: SpaceId) => { world.current?.go(to); setSpace(to); setOpen(null); setCall(null); };
  const lead = () => {
    const w = world.current;
    if (!w || !current) return;
    if (current.id === "start") return setFinale(true);
    w.walkToSpot(wayTo(space, current.where, current.id));
  };
  const pickLook = (k: HeroKind) => {
    world.current?.setHero(k);
    setHeroKind(k);
    try { localStorage.setItem("lrpg-hero", k); } catch {}
    setPicking(false);
    if (!doneRef.current.includes("keeper")) setNudge(true);
  };
  const skipGuide = () => { (["downstairs", "keeper", "board", "gate", "start"] as StepId[]).forEach(mark); setCall(null); };

  return (
    <div className="game">
      <div className="game-canvas" ref={host} />
      {!ready && <div className="game-loading">Lighting the hearth…</div>}

      <header className="hud-top">
        <div className="hud-brand">
          <b>{profile && space === "home" ? `${profile.name}'s room` : "Life RPG"}</b>
          <span>{PLACE[space]}</span>
        </div>
        {current ? (
          <div className="hud-next">
            <span className="hud-next-k">NEXT · {STEPS.indexOf(current) + 1}/{STEPS.length}</span>
            <span className="hud-next-t">{current.text}</span>
            <span className="dots">{STEPS.map((s) => <i key={s.id} className={done.includes(s.id) ? "on" : s.id === current.id ? "now" : ""} />)}</span>
            <button className="go" onClick={lead}>{current.id === "start" ? "Begin ▸" : "Lead me ▸"}</button>
            <button className="skip" onClick={skipGuide} aria-label="Skip the guide"><Icon name="close" size={14} /></button>
          </div>
        ) : (
          <div className="hud-next free"><span className="hud-next-k">FREE ROAM</span><span className="hud-next-t">The real quests are in your Messages.</span></div>
        )}
        {/* A shortcut to the practice table from anywhere (reviewer note: the guide is long before you can try a task) */}
        <button className="try-now" onClick={() => setOpen("table")}><Icon name="sword" size={16} /> Try a quest</button>
        {sms ? <a className="cta small" href={sms}><Icon name="letter" size={16} /> Text START</a> : <span className="cta small cta-off">Soon</span>}
      </header>

      {call && !open && (
        <div className="call" style={{ left: call.x, top: call.y }} onClick={() => world.current?.walkToSpot("keeper")}>
          Good morning, traveler! Over here.
        </div>
      )}
      {wear && sms && !open && !picking && (
        <div className="nudge wear">
          <span>Your phone can show this hero on every card too.</span>
          <a className="go" href={sms.replace(/body=[^&]*/, `body=${encodeURIComponent(`look ${wear}`)}`)} onClick={() => setTimeout(() => setWear(null), 400)}><Icon name="letter" size={15} /> Text &ldquo;look {wear}&rdquo;</a>
          <button className="skip" onClick={() => setWear(null)}>Later</button>
        </div>
      )}
      {nudge && !wear && !open && !picking && (
        <div className="nudge">
          <span>Your real chores join the game when you text them to the line. Try a practice duel here first?</span>
          <button className="go" onClick={() => { setNudge(false); setOpen("table"); }}>Try a quest now ▸</button>
          <button className="skip" onClick={() => setNudge(false)}>Explore first</button>
        </div>
      )}
      {hover && !open && <div className="hover-tag" style={{ left: hover.x, top: hover.y }}>{hover.label}</div>}

      <nav className="hud-bottom">
        <button className={space === "home" ? "on" : ""} onClick={() => travel("home")}><Icon name="bed" size={16} /> My room</button>
        <button className={space === "tavern" ? "on" : ""} onClick={() => travel("tavern")}><Icon name="mug" size={16} /> Tavern</button>
        <button className={space === "square" ? "on" : ""} onClick={() => travel("square")}><Icon name="house" size={16} /> Hearthmoor</button>
        <button onClick={() => setOpen("keeper")}><Icon name="lantern" size={16} /> Story</button>
        <button onClick={() => setOpen("guide")}><Icon name="scroll" size={16} /> Guide</button>
      </nav>
      <p className="hud-hint">Tap the floor to walk · tap people and things</p>

      {picking && (
        <CharacterCreate
          raceLocked={!!readStyle() && !profile?.rebirth}
          initial={(() => { try { return JSON.parse(localStorage.getItem("lrpg-style") || "null"); } catch { return null; } })()}
          onDone={(s) => { try { localStorage.setItem("lrpg-style", JSON.stringify(s)); } catch {} paintStandee(s).then((cv) => world.current?.setHeroCanvas(cv)); setWear(lookWords(s)); pickLook(s.race === "elf" || (s.race === "human" && s.body === 1) ? "hero_f" : "hero_m"); }}
        />
      )}
      {fade && <div className="door-fade"><span>{fade}</span></div>}
      {open && <Panel id={open} sms={sms} hero={profile} look={hero} onClose={close} onOpen={(id) => { if (id === "board" || id === "gate") mark(id); setOpen(id); }} />}
      {finale && (
        <Talk
          bg={art("region-1")}
          onClose={() => { setFinale(false); mark("start"); }}
          lines={[
            { who: "Your hero", color: "#b0322a", portrait: lookPortrait(hero), text: "That's the realm. The monsters, though, live in your world: the laundry, the form, the call you keep putting off." },
            { who: "Your hero", color: "#b0322a", portrait: lookPortrait(hero), text: "Here. Text START, tell me today's quests, and I'll be with you until every one of them falls." },
          ]}
          end={
            <>
              {sms ? <a className="cta" href={sms} onClick={() => mark("start")}><Icon name="letter" size={18} /> Text START</a> : null}
              <button className="link-btn" onClick={() => { setFinale(false); mark("start"); }}>Keep exploring</button>
            </>
          }
        />
      )}
    </div>
  );
}
