"use client";
import { useEffect, useState } from "react";

type Turn = { at: string; player: string; in: string; out: string[]; ms: number };

function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export default function LiveTurns() {
  const [turns, setTurns] = useState<Turn[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/turns", { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => alive && setTurns(j.turns ?? []))
        .catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (turns === null) return <div className="empty">Loading…</div>;
  if (turns.length === 0) return <div className="empty">No turns yet. Be the first hero.</div>;
  return (
    <div className="turns">
      {turns.map((t, i) => (
        <div key={i} className="turn">
          <div className="meta">hero {t.player} · {ago(t.at)}</div>
          <div className="bubble me">{t.in}</div>
          {t.out.map((o, j) => <div key={j} className="bubble them">{o}</div>)}
        </div>
      ))}
    </div>
  );
}
