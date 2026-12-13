// The picture a shared link shows (iMessage, Slack, X): the village, a carved title plaque and four heroes.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "Life RPG: text your to-dos, fight them as monsters, level up for real.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function font(family: string): Promise<ArrayBuffer> {
  const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}`, { headers: { "User-Agent": "curl/8" } }).then((r) => r.text());
  const url = css.match(/url\((https:[^)]+)\)/)?.[1];
  if (!url) throw new Error("font url not found");
  return fetch(url).then((r) => r.arrayBuffer());
}

const pub = (p: string) => path.join(process.cwd(), "public", p);
const dataUrl = async (p: string, type: string) => `data:${type};base64,${(await readFile(pub(p))).toString("base64")}`;

export default async function Image() {
  const [cinzel, inter, bg, ...heroes] = await Promise.all([
    font("Cinzel:wght@700"),
    font("Inter:wght@600"),
    dataUrl("art/bg-square.jpg", "image/jpeg"),
    ...["human-1", "elf-1", "beast-fox", "dragon-1"].map((h) => dataUrl(`heroes/${h}.png`, "image/png")),
  ]);
  return new ImageResponse(
    <div style={{ width: 1200, height: 630, display: "flex", position: "relative", fontFamily: "Inter" }}>
      <img src={bg} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0, objectFit: "cover" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 630, display: "flex", background: "linear-gradient(180deg, rgba(251,241,219,0.15) 0%, rgba(251,241,219,0.55) 55%, rgba(251,241,219,0.92) 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 630, display: "flex", border: "18px solid #6b3121", boxShadow: "inset 0 0 0 4px #c9952f" }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 1200, paddingTop: 58 }}>
        <div style={{ display: "flex", padding: "8px 52px 12px", borderRadius: 10, border: "5px solid #4a2e1a", background: "linear-gradient(180deg, #f9ecc9, #e9d19f)", boxShadow: "inset 0 0 0 3px #c9952f, 0 8px 20px rgba(50,30,12,0.35)", fontFamily: "Cinzel", fontSize: 92, color: "#3a2618", letterSpacing: 4 }}>Life RPG</div>
        <div style={{ display: "flex", marginTop: 18, fontFamily: "Cinzel", fontSize: 38, color: "#3a2618", textShadow: "0 1px 0 #fff8e6" }}>Life is an RPG. But you are the hero.</div>
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 64, width: 1200, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 34 }}>
        {heroes.map((h, i) => <img key={i} src={h} height={250} style={{ objectFit: "contain" }} />)}
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 30, width: 1200, display: "flex", justifyContent: "center", fontSize: 26, color: "#5a4636" }}>Text your to-dos on iMessage. Fight them as monsters. Level up for real.</div>
    </div>,
    { ...size, fonts: [{ name: "Cinzel", data: cinzel, weight: 700, style: "normal" }, { name: "Inter", data: inter, weight: 600, style: "normal" }] },
  );
}
