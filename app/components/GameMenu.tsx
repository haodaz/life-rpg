"use client";
// The game menu, laid out the way classic RPGs do it: a command list on the left with a ▶ cursor, the hero's status
// window on the right (their own standee, title, attributes), and a help line along the bottom that explains the
// command under the cursor. Windows sit side by side, never inside each other. Arrow keys, Enter and Esc work.
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { Standee } from "./CharacterCreate";
import type { IconName } from "@/lib/icons";
import type { PublicHero } from "@/lib/world";
import { GEAR, type Slot } from "@/lib/engine";

const SLOTS: [Slot, string, IconName][] = [["head", "Head", "helm"], ["body", "Body", "tunic"], ["hands", "Hands", "glove"], ["weapon", "Weapon", "sword"], ["trinket", "Charm", "amulet"]];

export type MenuAction = { kind: "open"; id: string } | { kind: "travel"; to: "home" | "tavern" | "square" | "cellar" } | { kind: "mirror" } | { kind: "link"; href: string };
type Cmd = { icon: IconName; title: string; help: string; act: MenuAction; here?: boolean };

const STATS: [keyof NonNullable<PublicHero["stats"]>, string][] = [["str", "STR"], ["dex", "DEX"], ["con", "CON"], ["int", "INT"], ["wis", "WIS"], ["cha", "CHA"]];

export default function GameMenu({ space, place, hero, heroCv, onAct, onClose }: {
  space: "home" | "tavern" | "square" | "cellar"; place: string; hero: PublicHero | null; heroCv: HTMLCanvasElement | null;
  onAct: (a: MenuAction) => void; onClose: () => void;
}) {
  const groups = useMemo(() => {
    const g: { name: string; cmds: Cmd[] }[] = [
      { name: "Adventure", cmds: [
        { icon: "sword", title: "Practice", help: "Type today's to-dos at the practice table and watch them become monsters.", act: { kind: "open", id: "table" } },
        { icon: "shield", title: "Ember Trials", help: "Five floors under the Realm Gate, fought with the attributes your real wins earned.", act: { kind: "open", id: "trials" } },
        { icon: "book", title: "Journal", help: "Today's quests as cards or a plain list. Done opens a text that is already written.", act: { kind: "open", id: "desk" } },
      ] },
      { name: "Travel", cmds: [
        { icon: "bed", title: "My room", help: "Upstairs: your trophies, your gear and the mirror.", act: { kind: "travel", to: "home" }, here: space === "home" },
        { icon: "mug", title: "Tavern", help: "The Sleeping Dragon: the Keeper, the quest board, the kitchen.", act: { kind: "travel", to: "tavern" }, here: space === "tavern" },
        { icon: "trap", title: "Cellar", help: "Down the trapdoor in the kitchen: monster jars, the Hearthlight cask, a sparring dummy.", act: { kind: "travel", to: "cellar" }, here: space === "cellar" },
        { icon: "house", title: "Hearthmoor", help: "The village square and the Realm Gate, where regions open as you grow.", act: { kind: "travel", to: "square" }, here: space === "square" },
      ] },
      { name: "Hero", cmds: [
        { icon: "mirror", title: "Mirror", help: "Change your hero's colours. Your people were chosen when you first woke.", act: { kind: "mirror" } },
        ...(hero?.token ? [{ icon: "scroll" as IconName, title: "Character sheet", help: "Your full sheet: stats, gear and the realm you have opened.", act: { kind: "link", href: `/hero/${hero.token}` } as MenuAction }] : []),
        { icon: "coin", title: "Merchant", help: "Wares bought by text, and the Hearthkeeper Pass, the full version.", act: { kind: "open", id: "merchant" } },
      ] },
      { name: "Realm", cmds: [
        { icon: "lantern", title: "Story", help: "The Keeper tells how this world runs on Hearthlight, and why it needs you.", act: { kind: "open", id: "keeper" } },
        { icon: "flame", title: "Hearth Board", help: "This week's heroes, ranked by the Hearthlight they sent home.", act: { kind: "open", id: "hearth" } },
        { icon: "scroll", title: "Guide", help: "Every word the line understands, and how a quest works.", act: { kind: "open", id: "guide" } },
      ] },
    ];
    return g;
  }, [space, hero?.token]);
  const flat = groups.flatMap((g) => g.cmds);
  const [cur, setCur] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setCur((c) => (c + 1) % flat.length); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setCur((c) => (c - 1 + flat.length) % flat.length); }
      else if (e.key === "Enter") { e.preventDefault(); onAct(flat[cur].act); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [flat, cur, onAct, onClose]);
  useEffect(() => { refs.current[cur]?.focus({ preventScroll: false }); }, [cur]);

  const st = hero?.stats ?? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
  let i = -1;
  return (
    <div className="gm" role="dialog" aria-label="Game menu" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="book">
        <div className="uw-plaque">Adventurer&apos;s Book</div>
        <span className="ribbon" aria-hidden="true" />
        <div className="book-pages">
          <div className="page left">
            {groups.map((g) => (
              <div key={g.name} className="gm-group">
                <p className="gm-gname">{g.name}</p>
                <div className="gm-grid">
                {g.cmds.map((c) => {
                  i += 1;
                  const n = i;
                  return (
                    <button key={c.title} ref={(el) => { refs.current[n] = el; }} className={`gm-cmd${n === cur ? " cur" : ""}${c.here ? " here" : ""}`}
                      onMouseEnter={() => setCur(n)} onFocus={() => setCur(n)} onClick={() => onAct(c.act)}>
                      <span className="umed"><Icon name={c.icon} size={24} /></span>
                      <span className="gm-label">{c.title}</span>
                      {c.here ? <em>here</em> : null}
                    </button>
                  );
                })}
                </div>
              </div>
            ))}
          </div>
          <div className="page right">
            <div className="gm-hero-top">
              <div className="gm-stand">{heroCv ? <Standee canvas={heroCv} className="gm-standee" /> : null}</div>
              <div className="gm-status">
                <p className="gm-name">{hero?.name ?? "Wanderer"}</p>
                <p className="gm-lv">Lv {hero?.level ?? 1} · {hero?.title ?? "Wanderer"}</p>
                <p className="gm-place"><Icon name="house" size={13} /> {place}</p>
                <div className="gm-stats">
                  {STATS.map(([k, label]) => <span key={k}><b>{st[k]}</b><em>{label}</em></span>)}
                </div>
                <p className="gm-deeds"><Icon name="flame" size={14} /> {hero?.streak ?? 0}-day streak · <Icon name="sword" size={14} /> {hero?.slain ?? 0} slain</p>
                {!hero ? <p className="gm-note">A visitor&apos;s page. Text the line and every number here becomes yours.</p> : null}
              </div>
            </div>
            <div className="gm-gear">
              <p>Equipment</p>
              <div className="gm-gear-row">
                {SLOTS.map(([slot, label, icon]) => {
                  const worn = (hero?.gear ?? []).map((id) => GEAR[id]).find((g) => g?.slot === slot);
                  return <span key={slot} className={worn ? "uslot" : "uslot empty"} title={worn ? worn.name : `${label}: empty`}><Icon name={icon} size={24} /><small>{label}</small></span>;
                })}
              </div>
            </div>
            <div className="gm-help" aria-live="polite"><b>{flat[cur]?.title}</b>{flat[cur]?.help}</div>
          </div>
        </div>
      </div>
      <button className="tk-skip gm-close" onClick={onClose}>Close</button>
    </div>
  );
}
