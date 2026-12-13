// Renders the card (PNG) sent with a reply, in the same look as the web world: a carved wooden frame with brass
// studs, a parchment page, a title plaque, Cinzel and Inter. Battle scenes, the tavern menu, the character sheet.
import { ImageResponse } from "next/og";
import type { Card, CardMonster, Slot } from "./engine";
import { ICONS, SLOT_ICON, type IconName } from "./icons";
import { KIND_ART, monsterArt } from "./world";
import { HERO_RAMPS, SWATCHES, type Part } from "./heroPalette";
import { bodyOf, type HeroStyle } from "./heroes";
import sharp from "sharp";

// Pictures on the card come from the site itself (monster art, the hero's face); no emoji.
const BASE = (process.env.PUBLIC_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
const monsterSrc = (m: CardMonster) => `${BASE}/art/${(m.kind && KIND_ART[m.kind]) || monsterArt(m.name)}.jpg`;
const faceSrc = (look?: string) => `${BASE}/art/look-${look === "hero_f" ? 2 : 1}-face.png`;

// ---------- the player's own standee, recoloured on the server (same exact-colour swap as the web mirror) ----------
const PARTS: Part[] = ["hair", "tunic", "cloak", "fur", "scale"];
const standeeCache = new Map<string, Promise<{ full: string; face: string } | null>>();
function standeeFor(style: HeroStyle): Promise<{ full: string; face: string } | null> {
  const key = JSON.stringify(style);
  let p = standeeCache.get(key);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${BASE}/heroes/${bodyOf(style)}.png`);
      if (!res.ok) return null;
      const { data, info } = await sharp(Buffer.from(await res.arrayBuffer())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const map = new Map<number, number>();
      for (const part of PARTS) {
        const from = HERO_RAMPS[part], to = SWATCHES[part][style[part]]?.ramp ?? from;
        from.forEach((f, i) => map.set(parseInt(f.slice(1), 16), parseInt((to[i] ?? f).slice(1), 16)));
      }
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        const t = map.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
        if (t !== undefined) { data[i] = t >> 16; data[i + 1] = (t >> 8) & 255; data[i + 2] = t & 255; }
      }
      // enlarge with nearest neighbour here, so the card keeps crisp pixels whatever size it draws them at
      const img = sharp(data, { raw: info });
      const full = await img.clone().resize(info.width * 2, info.height * 2, { kernel: "nearest" }).png().toBuffer();
      const face = await sharp(data, { raw: info }).extract({ left: 0, top: 0, width: info.width, height: Math.min(info.height, info.width) }).resize(info.width * 2, Math.min(info.height, info.width) * 2, { kernel: "nearest" }).png().toBuffer();
      return { full: `data:image/png;base64,${full.toString("base64")}`, face: `data:image/png;base64,${face.toString("base64")}` };
    })().catch(() => null);
    standeeCache.set(key, p);
  }
  return p;
}
type Pics = { full?: string; face?: string };

function Ico({ name, size, color }: { name: IconName; size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

const W = 900;
const H = 600;
const WOOD = "#7a3a26", WOOD2 = "#5e2a1a", BRASS = "#c9952f", BRASS_LT = "#ecc76a";
const PAPER = "#fbf1db", PAPER2 = "#f0dcb4";
const INK = "#3a2618"; // wood-dark ink for titles
const TEXT = "#5a4636";
const SUB = "#8a6a44";
const RED = "#a8352a";
const GLOW = "radial-gradient(circle, rgba(255,250,235,1) 0%, rgba(246,224,170,0.85) 45%, rgba(246,224,170,0) 70%)";

// The web world's two faces: Cinzel for titles and names, Inter for everything else.
const fontCache = new Map<string, Promise<ArrayBuffer>>();
function gfont(family: string): Promise<ArrayBuffer> {
  let p = fontCache.get(family);
  if (!p) {
    p = (async () => {
      // a plain user agent makes Google Fonts serve one TTF the renderer can read
      const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}`, { headers: { "User-Agent": "curl/8" } }).then((r) => r.text());
      const url = css.match(/url\((https:[^)]+)\)/)?.[1];
      if (!url) throw new Error("font url not found");
      return fetch(url).then((r) => r.arrayBuffer());
    })().catch((e) => { fontCache.delete(family); throw e; });
    fontCache.set(family, p);
  }
  return p;
}

const ascii = (s: string, fallback: string) => (/^[\x20-\x7e]+$/.test(s) ? s : fallback);
const heroName = (card: Card) => ascii(card.hero.name ?? "", "Hero") || "Hero";
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** A brass stud on the frame's corner. */
function Stud({ x, y }: { x: number; y: number }) {
  return <div style={{ position: "absolute", left: x, top: y, width: 16, height: 16, borderRadius: 999, background: `radial-gradient(circle at 35% 30%, ${BRASS_LT}, ${BRASS} 60%, #8a6420)`, boxShadow: "0 1px 2px rgba(0,0,0,0.5)" }} />;
}

/** The carved frame, the parchment page and the title plaque between two ornament rules. */
function Frame({ title, tone = INK, children }: { title: string; tone?: string; children: React.ReactNode }) {
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", padding: 16, background: `linear-gradient(135deg, ${WOOD}, ${WOOD2})`, fontFamily: "Inter", color: TEXT }}>
      <Stud x={6} y={6} /><Stud x={W - 22} y={6} /><Stud x={6} y={H - 22} /><Stud x={W - 22} y={H - 22} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", borderRadius: 8, border: `3px solid ${BRASS}`, background: `linear-gradient(180deg, ${PAPER} 0%, ${PAPER2} 100%)`, padding: "18px 26px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ flex: 1, height: 2, background: `linear-gradient(90deg, rgba(154,107,47,0), #9a6b2f)` }} />
          <div style={{ display: "flex", padding: "6px 30px 8px", borderRadius: 6, border: `3px solid #4a2e1a`, background: "linear-gradient(180deg, #f9ecc9, #e9d19f)", boxShadow: `inset 0 0 0 2px ${BRASS}`, fontFamily: "Cinzel", fontSize: 30, color: tone, letterSpacing: 2 }}>{title}</div>
          <div style={{ flex: 1, height: 2, background: `linear-gradient(90deg, #9a6b2f, rgba(154,107,47,0))` }} />
        </div>
        {children}
      </div>
    </div>
  );
}

/** One thin bar (no boxes): a track with a filled part. */
function Bar({ frac, width, color = BRASS, h = 8 }: { frac: number; width: number; color?: string; h?: number }) {
  return (
    <div style={{ display: "flex", width, height: h, borderRadius: 99, background: "rgba(120,80,30,0.18)" }}>
      <div style={{ display: "flex", width: Math.max(0, Math.min(1, frac)) * width, height: h, borderRadius: 99, background: color }} />
    </div>
  );
}

function Monster({ m, size }: { m: CardMonster; size: number }) {
  const name = ascii(m.name, "Shade");
  const heads = !m.dead && m.heads ? `${m.heads - (m.cut ?? 0)} of ${m.heads} heads left` : "";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: size + 40, position: "relative" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: size + 40, height: size + 40, borderRadius: 999, background: GLOW, opacity: m.dead ? 0.4 : 1 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: 999, overflow: "hidden" }}>
          {/* zoomed past the painting's own edge, so its border never shows inside the circle */}
          <img src={monsterSrc(m)} width={Math.round(size * 1.28)} height={Math.round(size * 1.28)} style={{ objectFit: "cover" }} />
        </div>
      </div>
      {m.dead ? <div style={{ position: "absolute", top: size * 0.42, display: "flex", padding: "4px 14px", border: `4px solid ${RED}`, borderRadius: 6, color: RED, fontFamily: "Cinzel", fontSize: 26, letterSpacing: 3, transform: "rotate(-12deg)", background: "rgba(251,241,219,0.75)" }}>DEFEATED</div> : null}
      <div style={{ display: "flex", marginTop: 4, fontFamily: "Cinzel", fontSize: size > 200 ? 30 : 22, color: m.dead ? SUB : INK, textAlign: "center", justifyContent: "center", lineHeight: 1.15 }}>{name}</div>
      {!m.dead ? <div style={{ display: "flex", marginTop: 4, fontSize: 16, fontWeight: 800, color: RED, letterSpacing: 1 }}>{`LEVEL ${m.level}`}</div> : null}
      {heads ? <div style={{ display: "flex", marginTop: 2, fontSize: 14, color: SUB }}>{heads}</div> : null}
    </div>
  );
}

/** The status line along the bottom: one strip, cells divided by hairlines. */
function StatusBar({ card, pics }: { card: Card; pics: Pics }) {
  const h = card.hero;
  const cell = { display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", flex: 1, borderLeft: "1px solid rgba(154,107,47,0.45)" };
  const lab = { display: "flex", fontSize: 12, fontWeight: 800, letterSpacing: 2, color: SUB };
  const num = { display: "flex", fontFamily: "Cinzel", fontSize: 26, color: INK, lineHeight: 1.1 };
  return (
    <div style={{ display: "flex", alignItems: "stretch", marginTop: 10, padding: "8px 0", borderTop: "2px solid #9a6b2f", borderBottom: "2px solid #9a6b2f", background: "rgba(232,205,150,0.35)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "0 16px 0 4px", flex: 2.2 }}>
        <img src={pics.face ?? faceSrc(h.look)} width={56} height={56} style={{ borderRadius: 999, background: "#fff7e6", objectFit: "cover" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: "Cinzel", fontSize: 22, color: INK }}>{heroName(card)}</div>
          <div style={{ display: "flex", fontSize: 14, fontWeight: 700, color: RED }}>{`Lv ${h.level} · ${titleCase(h.title)}`}</div>
        </div>
      </div>
      <div style={{ ...cell, flex: 1.6 }}>
        <div style={lab}>{`XP  ${h.into}/${h.need}`}</div>
        <div style={{ display: "flex", marginTop: 8 }}><Bar frac={h.into / h.need} width={150} /></div>
      </div>
      <div style={cell}><div style={lab}>SLAIN</div><div style={num}>{String(h.slain)}</div></div>
      <div style={cell}><div style={lab}>STREAK</div><div style={num}>{String(h.streak)}</div></div>
    </div>
  );
}

/** The hero standing in warm light, name and level under them (no window around them). */
function Standing({ card, pics, height }: { card: Card; pics: Pics; height: number }) {
  const h = card.hero;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 280 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", width: 260, height: height + 20, background: "radial-gradient(ellipse 60% 18% at 50% 96%, rgba(140,93,52,0.32), rgba(140,93,52,0) 70%)" }}>
        {pics.full ? <img src={pics.full} height={height} style={{ objectFit: "contain" }} /> : <img src={faceSrc(h.look)} width={height * 0.8} height={height * 0.8} style={{ borderRadius: 999 }} />}
      </div>
      <div style={{ display: "flex", fontFamily: "Cinzel", fontSize: 28, color: INK, marginTop: 6 }}>{heroName(card)}</div>
      <div style={{ display: "flex", fontSize: 15, fontWeight: 700, color: RED }}>{`Lv ${h.level} · ${titleCase(h.title)} · ${h.gold ?? 0} gold`}</div>
      <div style={{ display: "flex", marginTop: 8 }}><Bar frac={h.into / h.need} width={180} /></div>
    </div>
  );
}

const MENU_ICONS: IconName[] = ["sword", "scroll", "pouch", "pack", "trap", "book", "globe"];

/** The tavern menu: the hero standing on the left, the commands inked on the right with a cursor. */
function MenuView({ card, pics }: { card: Card; pics: Pics }) {
  return (
    <Frame title={titleCase(ascii(card.banner, "Life RPG"))}>
      <div style={{ display: "flex", flex: 1, alignItems: "center", marginTop: 8 }}>
        <Standing card={card} pics={pics} height={250} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 26 }}>
          {card.lines.slice(0, 7).map((l, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", height: 54, borderBottom: i < Math.min(7, card.lines.length) - 1 ? "1px dashed rgba(154,107,47,0.45)" : "none" }}>
              <div style={{ display: "flex", width: 26, fontSize: 18, color: RED }}>{i === 0 ? "▶" : ""}</div>
              <div style={{ display: "flex", width: 30, fontFamily: "Cinzel", fontSize: 22, color: i === 0 ? RED : SUB }}>{`${i + 1}`}</div>
              <div style={{ display: "flex", width: 46, alignItems: "center" }}>{MENU_ICONS[i] ? <Ico name={MENU_ICONS[i]} size={30} color={i === 0 ? RED : INK} /> : null}</div>
              <div style={{ display: "flex", fontFamily: "Cinzel", fontSize: 24, color: i === 0 ? RED : INK }}>{titleCase(ascii(l, ""))}</div>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

const STAT_ROWS: [string, string, string][] = [["str", "STR", "heavy quests"], ["dex", "DEX", "chores"], ["con", "CON", "streaks, sleep"], ["int", "INT", "study, bills"], ["wis", "WIS", "steps cut"], ["cha", "CHA", "calls, family"]];

/** The character sheet: the hero standing, six attributes as thin bars, gear inked beneath. */
function SheetView({ card, pics }: { card: Card; pics: Pics }) {
  const st = (card.hero.stats ?? {}) as Record<string, number>;
  const gear = card.hero.gear ?? [];
  return (
    <Frame title="Character Sheet">
      <div style={{ display: "flex", flex: 1, alignItems: "center", marginTop: 8 }}>
        <Standing card={card} pics={pics} height={240} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 30 }}>
          {STAT_ROWS.map(([k, label, from]) => {
            const v = st[k] ?? 8;
            return (
              <div key={k} style={{ display: "flex", alignItems: "center", height: 50 }}>
                <div style={{ display: "flex", width: 76, fontSize: 16, fontWeight: 800, letterSpacing: 2, color: SUB }}>{label}</div>
                <div style={{ display: "flex", width: 56, fontFamily: "Cinzel", fontSize: 30, color: INK }}>{String(v)}</div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <Bar frac={(v - 6) / 14} width={240} color={RED} h={7} />
                  <div style={{ display: "flex", fontSize: 12, color: SUB, marginTop: 4 }}>{from}</div>
                </div>
              </div>
            );
          })}
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 10 }}>
            {(["head", "body", "hands", "weapon", "trinket"] as Slot[]).map((slot) => (
              <div key={slot} style={{ display: "flex", opacity: gear.includes(slot) ? 1 : 0.25 }}><Ico name={SLOT_ICON[slot]} size={32} color={INK} /></div>
            ))}
            <div style={{ display: "flex", fontSize: 13, color: SUB }}>{`${card.hero.slain} slain · ${card.hero.streak}-day streak`}</div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

export function CardView({ card, pics = {} }: { card: Card; pics?: Pics }) {
  if (card.kind === "menu") return <MenuView card={card} pics={pics} />;
  if (card.kind === "hero") return <SheetView card={card} pics={pics} />;
  const ms = card.monsters.slice(0, 4);
  const size = ms.length === 1 ? 250 : ms.length === 2 ? 200 : ms.length === 3 ? 170 : 130;
  const tone = card.kind === "victory" ? "#8a5a10" : card.kind === "reminder" ? RED : INK;
  return (
    <Frame title={titleCase(ascii(card.banner, "Life RPG"))} tone={tone}>
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-around", marginTop: 6 }}>
        {ms.length ? ms.map((m, i) => <Monster key={i} m={m} size={size} />) : <div style={{ display: "flex", fontFamily: "Cinzel", fontSize: 28, color: SUB }}>The realm is quiet</div>}
      </div>
      <StatusBar card={card} pics={pics} />
    </Frame>
  );
}

export async function renderCard(card: Card): Promise<Buffer> {
  const [cinzel, inter, interBold, interBlack] = await Promise.all([gfont("Cinzel:wght@700"), gfont("Inter:wght@500"), gfont("Inter:wght@700"), gfont("Inter:wght@800")]);
  const pics: Pics = (card.hero.style && (await standeeFor(card.hero.style))) || {};
  const img = new ImageResponse(<CardView card={card} pics={pics} />, {
    width: W,
    height: H,
    fonts: [
      { name: "Cinzel", data: cinzel, weight: 700, style: "normal" },
      { name: "Inter", data: inter, weight: 500, style: "normal" },
      { name: "Inter", data: interBold, weight: 700, style: "normal" },
      { name: "Inter", data: interBlack, weight: 800, style: "normal" },
    ],
  });
  return Buffer.from(await img.arrayBuffer());
}
