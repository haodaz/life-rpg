"use client";
// The quest log on the hero's desk: today's board as a dashboard, or as a plain list like a notebook.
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

  return (
    <div className="ql">
      <button className="tk-skip" onClick={onClose}>Close</button>
      <header className="ql-head">
        <p className="kicker">{sample ? "A sample journal" : "Your journal"}</p>
        <h2>Today&apos;s quests</h2>
        <div className="ql-views" role="tablist">
          <button role="tab" aria-selected={view === "board"} className={view === "board" ? "on" : ""} onClick={() => setView("board")}>Board</button>
          <button role="tab" aria-selected={view === "list"} className={view === "list" ? "on" : ""} onClick={() => setView("list")}>List</button>
        </div>
      </header>

      {!log ? <p className="ql-wait">Opening your journal…</p> : (
        <div className="ql-body">
          <div className="ql-stats">
            <span><b>Lv {log.level}</b><i><s style={{ width: `${(log.into / log.need) * 100}%` }} /></i><em>{log.into}/{log.need} XP</em></span>
            <span><Icon name="flame" size={18} /><b>{log.streak}</b><em>day streak</em></span>
            <span><Icon name="sword" size={18} /><b>{log.winsToday}</b><em>won today</em></span>
            <span><Icon name="trap" size={18} /><b>{log.traps.length}</b><em>{log.traps[0] ? `next ${time(log.traps[0].at)}` : "traps set"}</em></span>
          </div>

          {log.monsters.length === 0 ? (
            <p className="ql-empty">The board is clear. Text the line your next quests.</p>
          ) : view === "board" ? (
            <div className="ql-cards">
              {log.monsters.map((m) => (
                <article key={m.id} className="ql-card">
                  <img src={art(KIND_ART[m.kind] ?? "monster-shade")} alt="" />
                  <div className="ql-card-main">
                    <b>{m.name} <span>Lv {m.level}</span></b>
                    <p>&ldquo;{m.task}&rdquo;</p>
                    {trapFor.get(m.name) ? <p className="ql-trap"><Icon name="clock" size={14} /> trap at {time(trapFor.get(m.name)!)}</p> : null}
                    {m.steps?.length ? (
                      <ol className="ql-steps">{m.steps.map((s, i) => <li key={i} className={i < (m.cut ?? 0) ? "cut" : ""}>{s}</li>)}</ol>
                    ) : null}
                    <div className="ql-acts">
                      {m.steps?.length && (m.cut ?? 0) < m.steps.length ? <a className="ql-btn" href={text(`hit ${m.short}`)}>Cut a head</a> : null}
                      <a className="ql-btn go" href={text(`${m.short} done`)}><Icon name="check" size={14} /> Done</a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <ul className="ql-list">
              {log.monsters.map((m) => (
                <li key={m.id}>
                  <a className="ql-box" href={text(`${m.short} done`)} aria-label={`Mark ${m.task} done`} />
                  <span className="ql-task">{m.task}</span>
                  <span className="ql-meta">{m.name} · Lv {m.level}{m.steps?.length ? ` · ${m.steps.length - (m.cut ?? 0)} heads left` : ""}{trapFor.get(m.name) ? ` · ${time(trapFor.get(m.name)!)}` : ""}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="ql-foot">{sample ? "This is a sample. Text the line your own to-dos and this journal fills in by itself." : "Tap Done and Messages opens with the words already written. Send it, and the monster falls."}</p>
          {sample && sms ? <a className="cta small" href={sms}><Icon name="letter" size={15} /> Text START</a> : null}
        </div>
      )}
    </div>
  );
}
