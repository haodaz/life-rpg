"use client";
// A dialogue scene in the style of drago's Talk.ts, in a light key: the place behind, the speaker's full portrait
// standing large in the middle (breathing), and a frameless dialogue bar that types each line.
// A line may carry `art`: a full-screen illustration replaces background and portrait (the hero turning to you).
import { useEffect, useState } from "react";

export type TalkLine = { who: string; text: string; portrait?: string; art?: string; color?: string };

export default function Talk({ bg, lines, end, onClose }: { bg: string; lines: TalkLine[]; end?: React.ReactNode; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const line = lines[i];
  const full = shown >= line.text.length;
  const last = i === lines.length - 1;

  useEffect(() => {
    setShown(0);
    const t = setInterval(() => setShown((n) => (n >= line.text.length ? n : n + 2)), 22);
    return () => clearInterval(t);
  }, [i, line.text]);

  const advance = () => {
    if (!full) return setShown(line.text.length);
    if (!last) setI(i + 1);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); advance(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div className="tk" onClick={advance} style={{ ["--tkc" as string]: line.color ?? "#a8730c" }}>
      {line.art ? (
        <div key={line.art} className="tk-art" style={{ backgroundImage: `url(${line.art})` }} />
      ) : (
        <>
          <div className="tk-bg" style={{ backgroundImage: `url(${bg})` }} />
          {line.portrait && <img key={line.portrait} className="tk-fig" src={line.portrait} alt={line.who} />}
        </>
      )}
      <div className="tk-veil" />
      <button className="tk-skip" onClick={(e) => { e.stopPropagation(); onClose(); }}>{last && full ? "Close" : "Skip"}</button>
      <div className="tk-box">
        <div className="tk-name">{line.who}</div>
        <p className="tk-line">{line.text.slice(0, shown)}</p>
        {last && full ? (
          <div className="tk-end" onClick={(e) => e.stopPropagation()}>{end}</div>
        ) : (
          <span className="tk-next">{full ? "▸" : ""}</span>
        )}
      </div>
    </div>
  );
}
