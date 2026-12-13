"use client";
// The quest log on the hero's desk, as an open journal: today's monsters on the left page (or a plain list, like a
// notebook), the chosen one drawn large on the right with its heads and the Done button.
// The web stays read-only: every button opens Messages with the move already written ("laundry done").
import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import { KIND_ART, art } from "@/lib/world";
import type { QuestLog as Log } from "@/app/api/hero/[token]/quests/route";

const SAMPLE: Log = {
  tz: "America/Los_Angeles", streak: 3, winsToday: 1, level: 3, into: 40, need: 90,
  monsters: [
    { id: 1, name: "Laundry Golem", kind: "golem", level: 2, task: "laundry at 7pm", short: "laundry", born: "2026-12-13" },
    { id: 2, name: "Tax Hydra", kind: "hydra", level: 5, task: "tax form", short: "tax", steps: ["Find last year's return", "Gather this year's forms", "Fill in page one, nothing more"], cut: 1, born: "2026-12-11" },
    { id: 3, name: "Spirit of Missing", kind: "spirit", level: 1, task: "call mom", short: "call mom", born: "2026-12-13" },
  ],
  traps: [{ label: "Laundry Golem", at: new Date(Date.now() + 3 * 3600_000).toISOString(), kind: "trap" }],
};

export default function QuestLog({ token, sms, onClose }: { token?: string; sms: string | null; onClose: () => void }) {
  const [log, setLog] = useState<Log | null>(token ? null : SAMPLE);
  const [view, setView] = useState<"board" | "list">(() => { try { return localStorage.getItem("lrpg-log-view") === "list" ? "list" : "board"; } catch { return "board"; } });
  useEffect(() => {
    if (!token) return;
    fetch(`/api/hero/${encodeURIComponent(token)}/quests`).then((r) => (r.ok ? r.json() : null)).then((j) => setLog(j ?? SAMPLE)).catch(() => setLog(SAMPLE));
  }, [token]);
  useEffect(() => { try { localStorage.setItem("lrpg-log-view", view); } catch {} }, [view]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const text = (body: string) => (sms ? sms.replace(/body=[^&]*/, `body=${encodeURIComponent(body)}`) : undefined);
  const time = (iso: string) => (log ? new Date(iso).toLocaleString("en-US", { timeZone: log.tz, weekday: "short", hour: "numeric", minute: "2-digit" }) : "");
  const trapFor = useMemo(() => new Map((log?.traps ?? []).filter((t) => t.kind === "trap").map((t) => [t.label, t.at])), [log]);
  const sample = !token;
  const [sel, setSel] = useState(0);
  const m = log?.monsters[Math.min(sel, (log?.monsters.length ?? 1) - 1)];
  const day = new Date().toLocaleDateString("en-US", { timeZone: log?.tz, weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="gm ql2" role="dialog" aria-label="Quest journal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="book">
        <div className="uw-plaque">{sample ? "A Sample Journal" : "Your Journal"}</div>
        <span className="ribbon" aria-hidden="true" />
        <div className="book-pages">
          <div className="bk-tabs" role="tablist" aria-label="Views">
            <button role="tab" aria-selected={view === "board"} className={`bk-tab t0${view === "board" ? " on" : ""}`} onClick={() => setView("board")}><Icon name="sword" size={22} /><span>Monsters</span></button>
            <button role="tab" aria-selected={view === "list"} className={`bk-tab t3${view === "list" ? " on" : ""}`} onClick={() => setView("list")}><Icon name="scroll" size={22} /><span>Plain list</span></button>
          </div>
          <div className="page left">
            {!log ? <p className="ql-wait">Opening your journal…</p> : (
              <div className="bk-chap" key={view}>
                <p className="bk-num">{day}</p>
                <h3>Today&apos;s quests</h3>
                <p className="bk-line">{log.monsters.length ? `${log.monsters.length} ${log.monsters.length === 1 ? "monster stands" : "monsters stand"} between you and tonight.` : "Nothing stands in your way tonight."}</p>
                <span className="bk-flourish" aria-hidden="true" />
                {log.monsters.length === 0 ? <p className="ql2-empty">The board is clear. Text the line your next quests.</p> : view === "board" ? (
                  <div className="bk-list">
                    {log.monsters.map((x, i) => (
                      <button key={x.id} className={`bk-entry ql2-row${x === m ? " cur" : ""}`} onClick={() => setSel(i)} onMouseEnter={() => setSel(i)}>
                        <img className="ql2-face" src={art(KIND_ART[x.kind] ?? "monster-shade")} alt="" />
                        <span className="bk-txt"><b>{x.name}<em className="lv">Lv {x.level}</em></b><small>&ldquo;{x.task}&rdquo;{trapFor.get(x.name) ? ` · trap ${time(trapFor.get(x.name)!)}` : ""}</small></span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <ul className="ql2-list">
                    {log.monsters.map((x) => (
                      <li key={x.id}>
                        <a className="ql2-box" href={text(`${x.short} done`)} aria-label={`Mark ${x.task} done`} />
                        <span><b>{x.task}</b><small>{x.name} · Lv {x.level}{x.steps?.length ? ` · ${x.steps.length - (x.cut ?? 0)} heads left` : ""}{trapFor.get(x.name) ? ` · ${time(trapFor.get(x.name)!)}` : ""}</small></span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {log ? (
              <div className="pd-bar ql2-bar">
                <span><em>LEVEL</em><b>{log.level}</b></span>
                <span><em>XP</em><b>{log.into}<small>/{log.need}</small></b></span>
                <span><em>STREAK</em><b>{log.streak}</b></span>
                <span><em>WON</em><b>{log.winsToday}</b></span>
                <span><em>TRAPS</em><b>{log.traps.length}</b></span>
              </div>
            ) : null}
          </div>
          <div className="page right ql2-right">
            {m ? (
              <div className="ql2-detail" key={m.id}>
                <img className="ql2-art" src={art(KIND_ART[m.kind] ?? "monster-shade")} alt={m.name} />
                <h3>{m.name}</h3>
                <p className="gm-lv">Level {m.level} · since {new Date(m.born + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
                <p className="ql2-quote">&ldquo;{m.task}&rdquo;</p>
                {trapFor.get(m.name) ? <p className="ql2-trap"><Icon name="clock" size={15} /> A trap springs {time(trapFor.get(m.name)!)}</p> : null}
                {m.steps?.length ? (
                  <ol className="ql2-steps">{m.steps.map((st, i) => <li key={i} className={i < (m.cut ?? 0) ? "cut" : ""}>{st}</li>)}</ol>
                ) : null}
                <div className="ql2-acts">
                  {m.steps?.length && (m.cut ?? 0) < m.steps.length ? <a className="ub" href={text(`hit ${m.short}`)}><Icon name="sword" size={15} /> Cut a head</a> : null}
                  <a className="cta small" href={text(`${m.short} done`)}><Icon name="check" size={15} /> Done</a>
                </div>
                <p className="ql2-foot">{sample ? "A sample. Text the line your own to-dos and this journal fills in by itself." : "Done opens Messages with the words already written. Send it, and the monster falls."}</p>
                {sample && sms ? <a className="ub" href={sms}><Icon name="letter" size={15} /> Text START</a> : null}
              </div>
            ) : (
              <div className="ql2-detail"><p className="ql2-foot">When you text the line your to-dos, each one appears here as a monster you can strike.</p>{sms ? <a className="cta small" href={sms}><Icon name="letter" size={15} /> Text START</a> : null}</div>
            )}
          </div>
        </div>
      </div>
      <button className="tk-skip gm-close" onClick={onClose}>Close</button>
    </div>
  );
}
