// Renders a retro RPG card (PNG) for a reply, on light parchment: battle scenes, the tavern menu, the character sheet.
import { ImageResponse } from "next/og";
import type { Card, CardMonster, Slot } from "./engine";
import { ICONS, SLOT_ICON, type IconName } from "./icons";
import { KIND_ART, monsterArt } from "./world";

// Pictures on the card come from the site itself (monster art, the hero's face); no emoji.
const BASE = (process.env.PUBLIC_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
const monsterSrc = (m: CardMonster) => `${BASE}/art/${(m.kind && KIND_ART[m.kind]) || monsterArt(m.name)}.jpg`;
const faceSrc = (look?: string) => `${BASE}/art/look-${look === "hero_f" ? 2 : 1}-face.png`;

function Ico({ name, size, color }: { name: IconName; size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

const W = 900;
const H = 600;
const PAGE = "#efe4cc"; // parchment
const WIN = "#fffaf0"; // window fill
const WIN2 = "#f8efdc";
const LINE = "#3b2f2a"; // window border, ink brown
const INK = "#2b2320";
const GOLD = "#a8730c";
const RED = "#c0392b";
const DIM = "#9c8f7a";
const GLOW = "radial-gradient(circle, #ffffff 0%, #f6e7c4 55%, rgba(246,231,196,0) 72%)";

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

const win = (extra: Record<string, unknown> = {}) => ({
  display: "flex", background: WIN, border: `6px solid ${LINE}`, borderRadius: 10, boxShadow: `6px 6px 0 rgba(59,47,42,0.2)`, ...extra,
});

function Pips({ n, max, color, size = 16 }: { n: number; max: number; color: string; size?: number }) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {Array.from({ length: max }, (_, i) => (
        <div key={i} style={{ width: size, height: size, background: i < n ? color : "transparent", border: `3px solid ${i < n ? color : DIM}` }} />
      ))}
    </div>
  );
}

function Frame({ title, color = INK, children }: { title: string; color?: string; children: React.ReactNode }) {
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: PAGE, padding: 18, fontFamily: "Pixel", color: INK }}>
      <div style={win({ justifyContent: "center", background: WIN2, padding: "16px 0", fontSize: 28, color, letterSpacing: 2 })}>{title}</div>
      {children}
    </div>
  );
}

function Monster({ m, wide }: { m: CardMonster; wide: boolean }) {
  const name = ascii(m.name, "Shade").toUpperCase();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: wide ? 380 : 190, opacity: m.dead ? 0.45 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: wide ? 210 : 140, height: wide ? 210 : 140, borderRadius: 999, background: GLOW }}>
        <img src={monsterSrc(m)} width={wide ? 180 : 120} height={wide ? 180 : 120} style={{ borderRadius: 999, border: `5px solid ${LINE}`, objectFit: "cover" }} />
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

const heroName = (card: Card) => ascii(card.hero.name ?? "", "HERO").toUpperCase() || "HERO";

function HeroBar({ card }: { card: Card }) {
  const h = card.hero;
  return (
    <div style={win({ alignItems: "center", justifyContent: "space-between", marginTop: 12, padding: "18px 22px" })}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 18 }}>{`${heroName(card)}  LV ${h.level}  ${h.title.toUpperCase()}`}</div>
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
  );
}

function Portrait({ card, size = 170 }: { card: Card; size?: number }) {
  const h = card.hero;
  return (
    <div style={win({ flexDirection: "column", alignItems: "center", justifyContent: "center", width: 300, background: WIN2, padding: 16 })}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: 999, background: GLOW }}>
        <img src={faceSrc(h.look)} width={Math.round(size * 0.86)} height={Math.round(size * 0.86)} style={{ borderRadius: 999, border: `5px solid ${LINE}` }} />
      </div>
      <div style={{ display: "flex", fontSize: 16, marginTop: 14 }}>{heroName(card)}</div>
      <div style={{ display: "flex", fontSize: 13, marginTop: 10, color: DIM }}>{`LV ${h.level} ${h.title.toUpperCase()}`}</div>
      <div style={{ display: "flex", alignItems: "center", marginTop: 14, gap: 8 }}>
        <div style={{ display: "flex", fontSize: 12, color: GOLD }}>XP</div>
        <Pips n={Math.round((h.into / h.need) * 8)} max={8} color={GOLD} size={11} />
      </div>
      <div style={{ display: "flex", fontSize: 16, marginTop: 14, color: GOLD }}>{`${h.gold ?? 0} G`}</div>
      <GearRow gear={h.gear ?? []} />
    </div>
  );
}

/** Five equipment slots under the portrait; worn gear fills them. */
function GearRow({ gear }: { gear: string[] }) {
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, background: gear[i] ? WIN : "transparent", border: `3px ${gear[i] ? "solid" : "dashed"} ${gear[i] ? LINE : DIM}`, borderRadius: 6 }}>
          {gear[i] && SLOT_ICON[gear[i] as Slot] ? <Ico name={SLOT_ICON[gear[i] as Slot]} size={26} color={GOLD} /> : null}
        </div>
      ))}
    </div>
  );
}

const MENU_ICONS: IconName[] = ["sword", "scroll", "pouch", "pack", "trap", "book", "globe"];

/** The tavern menu: hero portrait on the left, a command window with a cursor on the right. */
function MenuView({ card }: { card: Card }) {
  return (
    <Frame title={ascii(card.banner, "LIFE RPG")} color={GOLD}>
      <div style={{ display: "flex", flex: 1, marginTop: 12, gap: 12 }}>
        <Portrait card={card} />
        <div style={win({ flexDirection: "column", flex: 1, justifyContent: "center", padding: "10px 26px", gap: 4 })}>
          {card.lines.slice(0, 7).map((l, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", height: 46 }}>
              <div style={{ display: "flex", width: 30, fontSize: 18, color: RED }}>{i === 0 ? "▶" : ""}</div>
              <div style={{ display: "flex", width: 34, fontSize: 18, color: i === 0 ? RED : DIM }}>{`${i + 1}`}</div>
              <div style={{ display: "flex", width: 44, alignItems: "center" }}>{MENU_ICONS[i] ? <Ico name={MENU_ICONS[i]} size={26} color={i === 0 ? RED : GOLD} /> : null}</div>
              <div style={{ display: "flex", fontSize: 17, color: i === 0 ? RED : INK }}>{ascii(l, "")}</div>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

const STAT_ROWS: [string, string][] = [["str", "STR"], ["dex", "DEX"], ["con", "CON"], ["int", "INT"], ["wis", "WIS"], ["cha", "CHA"]];

/** The character sheet: portrait plus six attributes grown from real wins. */
function SheetView({ card }: { card: Card }) {
  const st = (card.hero.stats ?? {}) as Record<string, number>;
  return (
    <Frame title="CHARACTER SHEET">
      <div style={{ display: "flex", flex: 1, marginTop: 12, gap: 12 }}>
        <Portrait card={card} size={150} />
        <div style={win({ flexDirection: "column", flex: 1, justifyContent: "center", padding: "10px 30px", gap: 6 })}>
          {STAT_ROWS.map(([k, label]) => {
            const v = st[k] ?? 8;
            return (
              <div key={k} style={{ display: "flex", alignItems: "center", height: 48 }}>
                <div style={{ display: "flex", width: 90, fontSize: 20, color: GOLD }}>{label}</div>
                <div style={{ display: "flex", width: 60, fontSize: 20 }}>{String(v)}</div>
                <Pips n={Math.max(0, v - 8)} max={12} color={RED} size={12} />
              </div>
            );
          })}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 10, color: DIM }}>
            <div style={{ display: "flex" }}>{`SLAIN ${card.hero.slain}`}</div>
            <div style={{ display: "flex" }}>{`STREAK ${card.hero.streak}`}</div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

export function CardView({ card }: { card: Card }) {
  if (card.kind === "menu") return <MenuView card={card} />;
  if (card.kind === "hero") return <SheetView card={card} />;
  const ms = card.monsters.slice(0, 4);
  const wide = ms.length === 1;
  const bannerColor = card.kind === "victory" ? GOLD : card.kind === "reminder" ? RED : INK;
  return (
    <Frame title={ascii(card.banner, "LIFE RPG")} color={bannerColor}>
      <div style={win({ flex: 1, alignItems: "center", justifyContent: "space-around", background: `linear-gradient(180deg, ${WIN} 0%, ${WIN2} 100%)`, marginTop: 12, padding: "10px 16px" })}>
        {ms.length ? ms.map((m, i) => <Monster key={i} m={m} wide={wide} />) : <div style={{ display: "flex", fontSize: 20, color: DIM }}>THE REALM IS QUIET</div>}
      </div>
      <HeroBar card={card} />
    </Frame>
  );
}

export async function renderCard(card: Card): Promise<Buffer> {
  const font = await pixelFont();
  const img = new ImageResponse(<CardView card={card} />, {
    width: W,
    height: H,
    fonts: [{ name: "Pixel", data: font, weight: 400, style: "normal" }],
  });
  return Buffer.from(await img.arrayBuffer());
}
