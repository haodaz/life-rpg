"use client";
// The opening scene: the Keeper explains the bargain line by line (JRPG-style face portrait in the dialog box),
// then the whole scene turns: your hero faces you and holds the phone out of the screen.
import { useState } from "react";
import { PROLOGUE, art } from "@/lib/world";

export default function Prologue({ sms }: { sms: string | null }) {
  const [i, setI] = useState(0);
  const line = PROLOGUE[i];
  const last = i === PROLOGUE.length - 1;
  const hero = line.who === "hero";
  const next = () => !last && setI(i + 1);
  return (
    <section className={hero ? "scene scene-turn" : "scene"}>
      <img key={hero ? "turn" : "tavern"} className="scene-bg" src={art(hero ? "hero-phone" : "tavern")} alt={hero ? "Your hero turns and holds a phone out to you" : "The Sleeping Dragon tavern"} />
      <div className="scene-veil" />
      <div className="dialog" onClick={next} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && next()}>
        {!hero && <img className="face" src={art("keeper")} alt="The Keeper" />}
        <div className="dialog-body">
          <div className="dialog-name">{hero ? "Your hero" : "The Keeper"}</div>
          <p key={i} className="dialog-text">{line.text}</p>
          {last ? (
            <div className="dialog-actions">
              {sms ? <a className="cta" href={sms} onClick={(e) => e.stopPropagation()}>💬 Text START</a> : <span className="cta cta-off">Number coming soon</span>}
              <button className="link-btn" onClick={(e) => { e.stopPropagation(); setI(0); }}>Replay</button>
            </div>
          ) : (
            <div className="dialog-next">{i + 1} / {PROLOGUE.length} · tap ▸</div>
          )}
        </div>
      </div>
    </section>
  );
}
