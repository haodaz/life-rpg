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
type Chapter = { name: string; icon: IconName; line: string; cmds: Cmd[] };

const STATS: [keyof NonNullable<PublicHero["stats"]>, string][] = [["str", "STR"], ["dex", "DEX"], ["con", "CON"], ["int", "INT"], ["wis", "WIS"], ["cha", "CHA"]];

export default function GameMenu({ space, place, hero, heroCv, onAct, onClose }: {
  space: "home" | "tavern" | "square" | "cellar"; place: string; hero: PublicHero | null; heroCv: HTMLCanvasElement | null;
  onAct: (a: MenuAction) => void; onClose: () => void;
}) {
  const groups = useMemo(() => {
    const g: Chapter[] = [
      { name: "Adventure", icon: "sword", line: "Fight what your day throws at you.", cmds: [
        { icon: "sword", title: "Practice", help: "Type today's to-dos at the practice table and watch them become monsters.", act: { kind: "open", id: "table" } },
        { icon: "shield", title: "Ember Trials", help: "Five floors under the Realm Gate, fought with the attributes your real wins earned.", act: { kind: "open", id: "trials" } },
        { icon: "book", title: "Journal", help: "Today's quests as cards or a plain list. Done opens a text that is already written.", act: { kind: "open", id: "desk" } },
      ] },
      { name: "Travel", icon: "globe", line: "Where your feet can take you.", cmds: [
        { icon: "bed", title: "My room", help: "Upstairs: your trophies, your gear and the mirror.", act: { kind: "travel", to: "home" }, here: space === "home" },
        { icon: "mug", title: "Tavern", help: "The Sleeping Dragon: the Keeper, the quest board, the kitchen.", act: { kind: "travel", to: "tavern" }, here: space === "tavern" },
        { icon: "trap", title: "Cellar", help: "Down the trapdoor in the kitchen: monster jars, the Hearthlight cask, a sparring dummy.", act: { kind: "travel", to: "cellar" }, here: space === "cellar" },
        { icon: "house", title: "Hearthmoor", help: "The village square and the Realm Gate, where regions open as you grow.", act: { kind: "travel", to: "square" }, here: space === "square" },
      ] },
      { name: "Hero", icon: "helm", line: "Who you are, and what you carry.", cmds: [
        { icon: "mirror", title: "Mirror", help: "Change your hero's colours. Your people were chosen when you first woke.", act: { kind: "mirror" } },
        ...(hero?.token ? [{ icon: "scroll" as IconName, title: "Character sheet", help: "Your full sheet: stats, gear and the realm you have opened.", act: { kind: "link", href: `/hero/${hero.token}` } as MenuAction }] : []),
        { icon: "coin", title: "Merchant", help: "Wares bought by text, and the Hearthkeeper Pass, the full version.", act: { kind: "open", id: "merchant" } },
      ] },
      { name: "Realm", icon: "lantern", line: "How this world runs, and who keeps it lit.", cmds: [
        { icon: "lantern", title: "Story", help: "The Keeper tells how this world runs on Hearthlight, and why it needs you.", act: { kind: "open", id: "keeper" } },
        { icon: "flame", title: "Hearth Board", help: "This week's heroes, ranked by the Hearthlight they sent home.", act: { kind: "open", id: "hearth" } },
        { icon: "scroll", title: "Guide", help: "Every word the line understands, and how a quest works.", act: { kind: "open", id: "guide" } },
      ] },
    ];
    return g;
  }, [space, hero?.token]);
  // one chapter at a time, like a real book: tabs switch chapters, the page lists only that chapter's entries
  const [tab, setTab] = useState(0);
  const cmds = groups[tab]?.cmds ?? [];
  const [cur, setCur] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (t: number) => { setTab((t + groups.length) % groups.length); setCur(0); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowDown") { e.preventDefault(); setCur((c) => (c + 1) % cmds.length); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setCur((c) => (c - 1 + cmds.length) % cmds.length); }
      else if (e.key === "ArrowRight") { e.preventDefault(); pick(tab + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); pick(tab - 1); }
      else if (e.key === "Enter") { e.preventDefault(); if (cmds[cur]) onAct(cmds[cur].act); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  useEffect(() => { refs.current[cur]?.focus({ preventScroll: true }); }, [cur, tab]);

  const st = hero?.stats ?? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
  return (
    <div className="gm" role="dialog" aria-label="Game menu" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="book">
        <div className="uw-plaque">Adventurer&apos;s Book</div>
        <span className="ribbon" aria-hidden="true" />
        <div className="book-pages">
          <div className="bk-tabs" role="tablist" aria-label="Chapters">
            {groups.map((g, t) => (
              <button key={g.name} role="tab" aria-selected={t === tab} className={`bk-tab t${t}${t === tab ? " on" : ""}`} onClick={() => pick(t)}>
                <Icon name={g.icon} size={22} /><span>{g.name}</span>
              </button>
            ))}
          </div>
          <div className="page left">
            <div className="bk-chap" key={tab}>
              <p className="bk-num">Chapter {["I", "II", "III", "IV"][tab]}</p>
              <h3>{groups[tab].name}</h3>
              <p className="bk-line">{groups[tab].line}</p>
              <span className="bk-flourish" aria-hidden="true" />
              <div className="bk-list">
                {cmds.map((c, n) => (
                  <button key={c.title} ref={(el) => { refs.current[n] = el; }} className={`bk-entry${n === cur ? " cur" : ""}${c.here ? " here" : ""}`}
                    onMouseEnter={() => setCur(n)} onFocus={() => setCur(n)} onClick={() => onAct(c.act)}>
                    <span className="bk-ico"><Icon name={c.icon} size={40} /></span>
                    <span className="bk-txt"><b>{c.title}{c.here ? <em>You are here</em> : null}</b><small>{c.help}</small></span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="page right">
            <div className="pd-head">
              <p className="gm-name">{hero?.name ?? "Wanderer"}</p>
              <p className="gm-lv">Lv {hero?.level ?? 1} · {hero?.title ?? "Wanderer"}</p>
              <p className="gm-place"><Icon name="house" size={13} /> {place}</p>
            </div>
            {/* paper doll: gear in two columns either side of the hero */}
            <div className="pd-doll">
              {[SLOTS.slice(0, 3), SLOTS.slice(3)].map((col, ci) => (
                <div key={ci} className={`pd-col ${ci ? "r" : "l"}`}>
                  {col.map(([slot, label, icon]) => {
                    const worn = (hero?.gear ?? []).map((id) => GEAR[id]).find((g) => g?.slot === slot);
                    return (
                      <div key={slot} className="pd-slot" title={worn ? worn.name : `${label}: empty`}>
                        <span className={worn ? "uslot" : "uslot empty"}><Icon name={icon} size={26} /></span>
                        <small>{worn ? worn.name : label}</small>
                      </div>
                    );
                  })}
                </div>
              )).flatMap((c, i) => (i === 0 ? [c, <div key="s" className="pd-stand">{heroCv ? <Standee canvas={heroCv} className="gm-standee" /> : null}</div>] : [c]))}
            </div>
            {/* the status bar under the hero: one strip, numbers divided by hairlines, no box per number */}
            <div className="pd-bar">
              {STATS.map(([k, label]) => <span key={k}><em>{label}</em><b>{st[k]}</b></span>)}
            </div>
            <p className="pd-deeds"><Icon name="flame" size={14} /> {hero?.streak ?? 0}-day streak <i /> <Icon name="sword" size={14} /> {hero?.slain ?? 0} slain</p>
            {!hero ? <p className="gm-note pd-note">A visitor&apos;s page. Text the line and every number here becomes yours.</p> : null}
          </div>
        </div>
      </div>
      <button className="tk-skip gm-close" onClick={onClose}>Close</button>
    </div>
  );
}
