"use client";
// The quest board, told by Ember the hearth dragon: five pages, one idea each, never a page to scroll.
// Talk style: Ember's full portrait stands in the tavern, the page floats beside her without frames.
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { art } from "@/lib/world";

type Page = { title: string; line: string; show: React.ReactNode };

const Medal = ({ src, name, sub }: { src: string; name: string; sub?: string }) => (
  <figure className="qs-medal">
    <img src={art(src)} alt={name} />
    <figcaption>{name}{sub ? <em>{sub}</em> : null}</figcaption>
  </figure>
);

const PAGES: Page[] = [
  {
    title: "Your world makes monsters",
    line: "Every errand you keep carrying casts a shadow over here. Leave it long enough and it grows teeth. I can smell a few on you already.",
    show: (
      <div className="qs-row">
        <Medal src="monster-golem" name="Laundry Golem" />
        <Medal src="monster-hydra" name="Tax Hydra" />
        <Medal src="monster-spirit" name="Spirit of Missing" />
      </div>
    ),
  },
  {
    title: "Name them, and they take shape",
    line: "Text the line your to-dos, commas between them. Each one steps out of the dark as a monster, as heavy as the task sounds.",
    show: (
      <div className="qs-chat">
        <p className="bubble me">laundry at 7pm, tax form, call mom</p>
        <p className="bubble them">Three monsters appear!{"\n"}Laundry Golem Lv2  ▰▰{"\n"}Tax Hydra Lv5  ▰▰▰▰▰{"\n"}Spirit of Missing Lv1  ▰</p>
      </div>
    ),
  },
  {
    title: "Big ones have heads",
    line: "Some quests are too big to face at once. Those split into three small first steps, and you only ever fight one head at a time.",
    show: (
      <div className="qs-row qs-heads">
        <Medal src="monster-hydra" name="Tax Hydra" sub="3 heads" />
        <ol>
          <li className="cut">Find last year&apos;s return</li>
          <li>Gather this year&apos;s forms</li>
          <li>Fill in page one, nothing more</li>
        </ol>
      </div>
    ),
  },
  {
    title: "Set a trap",
    line: "Give a quest a time and I keep watch. When it stirs, the line texts you first. That is your moment to strike.",
    show: (
      <div className="qs-row qs-trap">
        <Icon name="clock" size={76} stroke={1.5} />
        <div>
          <b>7:00 PM · Trap sprung</b>
          <span>The Laundry Golem stirs. Strike now.</span>
        </div>
      </div>
    ),
  },
  {
    title: "Light flows home",
    line: "Do the real thing, then text \"laundry done\". The monster falls, Hearthlight flows back into this fire, and you grow. Skip it, and it grows instead.",
    show: (
      <div className="qs-row qs-loot">
        <span><Icon name="flame" size={30} /> Hearthlight +30</span>
        <span><Icon name="coin" size={30} /> Gold +10</span>
        <span><Icon name="tunic" size={30} /> Freshly Laundered Tunic</span>
      </div>
    ),
  },
];

export default function QuestStory({ sms, onClose, onOpen }: { sms: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  const [i, setI] = useState(0);
  const last = i === PAGES.length - 1;
  const page = PAGES[i];
  const go = (d: number) => setI((n) => Math.min(PAGES.length - 1, Math.max(0, n + d)));

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div className="qs" style={{ ["--tkc" as string]: "#5fae8a" }}>
      <div className="tk-bg" style={{ backgroundImage: `url(${art("tavern")})` }} />
      <div className="qs-veil" />
      <img className="qs-fig" src="/art/npc-dragon.webp" alt="Ember, the hearth dragon" />
      <button className="tk-skip" onClick={onClose}>{last ? "Close" : "Skip"}</button>

      <section key={i} className="qs-page">
        <p className="qs-who">Ember · the hearth dragon <span>{i + 1} / {PAGES.length}</span></p>
        <h2>{page.title}</h2>
        <p className="qs-line">{page.line}</p>
        <div className="qs-show">{page.show}</div>

        <div className="qs-nav">
          <button className="qs-back" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous page"><Icon name="arrow" size={18} className="flip" /></button>
          <span className="dots">{PAGES.map((_, n) => <i key={n} className={n < i ? "on" : n === i ? "now" : ""} />)}</span>
          {last ? (
            <span className="qs-end">
              <button className="cta small" onClick={() => onOpen("table")}><Icon name="sword" size={16} /> Try it with your own to-do</button>
              {sms ? <a className="cta small ghost" href={sms}><Icon name="letter" size={16} /> Text START</a> : null}
            </span>
          ) : (
            <button className="go" onClick={() => go(1)}>Next <Icon name="arrow" size={16} /></button>
          )}
        </div>
      </section>
    </div>
  );
}
