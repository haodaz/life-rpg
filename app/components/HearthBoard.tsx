"use client";
// This week's Hearth Board: who sent the most Hearthlight home. Epithets only; real names never show.
import { useEffect, useState } from "react";
import Icon from "./Icon";
import type { BoardRow } from "@/lib/hearthboard";

export default function HearthBoard() {
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  useEffect(() => { fetch("/api/board").then((r) => r.json()).then((j) => setRows(j.rows ?? [])).catch(() => setRows([])); }, []);
  return (
    <div className="hb">
      <h3 className="mt">The Hearth Board <em>this week</em></h3>
      {rows === null ? <p className="sub">Reading the embers…</p> : rows.length === 0 ? (
        <p className="sub">No Hearthlight yet this week. The first real win puts a hero at the top.</p>
      ) : (
        <ol className="hb-list">
          {rows.map((r, i) => (
            <li key={r.epithet + i} className={i < 3 ? `top t${i + 1}` : ""}>
              <span className="hb-place">{i + 1}</span>
              <span className="hb-name"><b>{r.epithet.replace(/^the /, "The ")}</b><em>{r.race} · Lv {r.level} {r.title}</em></span>
              <span className="hb-xp"><Icon name="flame" size={14} /> {r.weekXp}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="sub small">Heroes appear under an epithet, never their name. Text &quot;rank&quot; to find yours.</p>
    </div>
  );
}
