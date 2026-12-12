// Renders a retro RPG battle card (PNG) for a reply: the monsters with HP pips, the hero with an XP bar.
import { ImageResponse } from "next/og";
import type { Card, CardMonster } from "./engine";

const W = 900;
const H = 600;
const INK = "#ffffff";
const WIN = "#1b2a8a";
const WIN2 = "#0f1a5c";
const GOLD = "#ffd84a";
const RED = "#ff4d5e";
const DIM = "#7f88c9";

let fontP: Promise<ArrayBuffer> | null = null;
function pixelFont(): Promise<ArrayBuffer> {
  fontP ??= (async () => {
    // A plain user agent makes Google Fonts serve one full TTF, which the renderer can read.
    const css = await fetch("https://fonts.googleapis.com/css2?family=Press+Start+2P", {
      headers: { "User-Agent": "curl/8" },
    }).then((r) => r.text());
    const url = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!url) throw new Error("font url not found");
    return fetch(url).then((r) => r.arrayBuffer());
  })().catch((e) => { fontP = null; throw e; });
  return fontP;
}

const ascii = (s: string, fallback: string) => (/^[\x20-\x7e]+$/.test(s) ? s : fallback);

function Pips({ n, max, color, size = 16 }: { n: number; max: number; color: string; size?: number }) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {Array.from({ length: max }, (_, i) => (
        <div key={i} style={{ width: size, height: size, background: i < n ? color : "transparent", border: `3px solid ${i < n ? color : DIM}` }} />
      ))}
    </div>
  );
}

function Monster({ m, wide }: { m: CardMonster; wide: boolean }) {
  const name = ascii(m.name, "Shade").toUpperCase();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: wide ? 380 : 190, opacity: m.dead ? 0.45 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: wide ? 210 : 140, height: wide ? 210 : 140, borderRadius: 999, background: "radial-gradient(circle, #c9d2ff 0%, #6f7fe0 55%, rgba(27,42,138,0) 72%)" }}>
        <div style={{ display: "flex", fontSize: wide ? 130 : 84, lineHeight: 1, filter: m.dead ? "grayscale(1)" : "none" }}>{m.emoji}</div>
      </div>
      <div style={{ display: "flex", fontSize: wide ? 18 : 12, marginTop: 14, textAlign: "center", lineHeight: 1.5, justifyContent: "center" }}>{name}</div>
      <div style={{ display: "flex", fontSize: wide ? 16 : 12, marginTop: 8, color: m.dead ? RED : GOLD }}>{m.dead ? "DEFEATED" : `LV ${m.level}`}</div>
      {!m.dead && (
        <div style={{ display: "flex", marginTop: 10 }}>
          <Pips n={m.level} max={Math.min(9, Math.max(m.level, 5))} color={RED} size={wide ? 18 : 12} />
        </div>
      )}
      {!m.dead && m.heads ? (
        <div style={{ display: "flex", fontSize: 11, marginTop: 10, color: DIM }}>{`HEADS ${m.heads - (m.cut ?? 0)}/${m.heads}`}</div>
      ) : null}
    </div>
  );
}

const MENU_ICONS = ["⚔️", "🧍", "🏪", "🎒", "🪤", "📖", "🌐"];

/** The main menu: hero portrait on the left, a command window with a blinking-style cursor on the right. */
function MenuView({ card }: { card: Card }) {
  const h = card.hero;
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#000", padding: 18, fontFamily: "Pixel", color: INK }}>
      <div style={{ display: "flex", justifyContent: "center", background: WIN2, border: `6px solid ${INK}`, borderRadius: 10, padding: "16px 0", fontSize: 30, color: GOLD, letterSpacing: 4 }}>
        LIFE RPG
      </div>
      <div style={{ display: "flex", flex: 1, marginTop: 12, gap: 12 }}>
        {/* hero window */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 300, background: `linear-gradient(180deg, ${WIN2} 0%, ${WIN} 100%)`, border: `6px solid ${INK}`, borderRadius: 10, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 170, height: 170, borderRadius: 999, background: "radial-gradient(circle, #c9d2ff 0%, #6f7fe0 55%, rgba(27,42,138,0) 72%)" }}>
            <div style={{ display: "flex", fontSize: 104, lineHeight: 1 }}>🦸</div>
          </div>
          <div style={{ display: "flex", fontSize: 18, marginTop: 14 }}>{`HERO LV ${h.level}`}</div>
          <div style={{ display: "flex", fontSize: 13, marginTop: 10, color: DIM }}>{h.title.toUpperCase()}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 14, gap: 8 }}>
            <div style={{ display: "flex", fontSize: 12, color: GOLD }}>XP</div>
            <Pips n={Math.round((h.into / h.need) * 8)} max={8} color={GOLD} size={11} />
          </div>
          <div style={{ display: "flex", fontSize: 16, marginTop: 14, color: GOLD }}>{`${h.gold ?? 0} G`}</div>
        </div>
        {/* command window */}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", background: WIN, border: `6px solid ${INK}`, borderRadius: 10, padding: "10px 26px", gap: 4 }}>
          {card.lines.slice(0, 7).map((l, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", height: 46 }}>
              <div style={{ display: "flex", width: 30, fontSize: 18, color: GOLD }}>{i === 0 ? "▶" : ""}</div>
              <div style={{ display: "flex", width: 34, fontSize: 18, color: i === 0 ? GOLD : DIM }}>{`${i + 1}`}</div>
              <div style={{ display: "flex", width: 44, fontSize: 26, lineHeight: 1 }}>{MENU_ICONS[i] ?? ""}</div>
              <div style={{ display: "flex", fontSize: 17, color: i === 0 ? GOLD : INK }}>{ascii(l, "")}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CardView({ card }: { card: Card }) {
  if (card.kind === "menu") return <MenuView card={card} />;
  const ms = card.monsters.slice(0, 4);
  const wide = ms.length === 1;
  const h = card.hero;
  const bannerColor = card.kind === "victory" ? GOLD : card.kind === "reminder" ? RED : INK;
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#000", padding: 18, fontFamily: "Pixel", color: INK }}>
      {/* banner window */}
      <div style={{ display: "flex", justifyContent: "center", background: WIN2, border: `6px solid ${INK}`, borderRadius: 10, padding: "16px 0", fontSize: 30, color: bannerColor, letterSpacing: 2 }}>
        {ascii(card.banner, "LIFE RPG")}
      </div>
      {/* battle field */}
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-around", background: `linear-gradient(180deg, ${WIN2} 0%, ${WIN} 100%)`, border: `6px solid ${INK}`, borderRadius: 10, marginTop: 12, padding: "10px 16px" }}>
        {ms.length ? ms.map((m, i) => <Monster key={i} m={m} wide={wide} />) : <div style={{ display: "flex", fontSize: 20, color: DIM }}>THE REALM IS QUIET</div>}
      </div>
      {/* hero window */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: WIN, border: `6px solid ${INK}`, borderRadius: 10, marginTop: 12, padding: "18px 22px" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 18 }}>{`HERO  LV ${h.level}  ${h.title.toUpperCase()}`}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 12, gap: 12 }}>
            <div style={{ display: "flex", fontSize: 14, color: GOLD }}>XP</div>
            <Pips n={Math.round((h.into / h.need) * 12)} max={12} color={GOLD} size={14} />
            <div style={{ display: "flex", fontSize: 12, color: DIM }}>{`${h.into}/${h.need}`}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 14, gap: 10 }}>
          <div style={{ display: "flex" }}>{`SLAIN ${h.slain}`}</div>
          <div style={{ display: "flex", color: h.streak ? GOLD : DIM }}>{`STREAK ${h.streak}`}</div>
        </div>
      </div>
    </div>
  );
}

export async function renderCard(card: Card): Promise<Buffer> {
  const font = await pixelFont();
  const img = new ImageResponse(<CardView card={card} />, {
    width: W,
    height: H,
    emoji: "twemoji",
    fonts: [{ name: "Pixel", data: font, weight: 400, style: "normal" }],
  });
  return Buffer.from(await img.arrayBuffer());
}
