// Turn a cut-out chibi hero concept into a palette-locked pixel standee (after drago's pixelize_portrait.mjs).
//   node scripts/pixelize_hero.mjs <in.png|webp> <out.png> [--h=320] [--head=0.42] [--scale=3]
// Every colour lands on a named ramp of lib/heroPalette.ts, so the creator can swap hair, tunic, cloak and
// leather colours at runtime by exact colour match. Hair and leather are both brown: brown above the `head`
// line counts as hair, below it as leather, so recolouring hair never repaints boots.
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => { const [k, v = "1"] = a.slice(2).split("="); return [k, v]; }));
const [inPath, outPath] = args.filter((a) => !a.startsWith("--"));
const box = (v) => (v ? v.split(",").map(Number) : null);
const HAIRBOX = box(flags.hairbox); // box where brown is hair even below the head line (a long braid)
const HEADSKIP = new Set((flags.headskip || "").split(",").filter(Boolean)); // ramps never used above the head line
const STEELBOX = box(flags.steelbox); // if given, steel only inside it (grey skin is not a blade)
const NOHAIR = flags.nohair ? flags.nohair.split(",").map(Number) : null; // box (fractions) where brown is never hair, e.g. a sword hilt
const FURSAT = Number(flags.fursat || 0.36);
const TUNIC_OK = !(flags.skip || "").split(",").includes("tunic");
const H = Number(flags.h || 320), HEAD = Number(flags.head || 0.42), SCALE = Number(flags.scale || 3);

// Read the ramps straight from the TS source so there is one palette.
const src = fs.readFileSync(join(root, "lib/heroPalette.ts"), "utf8");
const block = src.slice(src.indexOf("export const HERO_RAMPS"), src.indexOf("} as const"));
const ramps = [...block.matchAll(/(\w+):\s*\[([^\]]+)\]/g)].map((m) => ({ name: m[1], cols: [...m[2].matchAll(/"#([0-9a-f]{6})"/gi)].map((c) => c[1]) }));
const rgb = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
// Race skins (fur, scale) only exist for the race that has them; --skip= drops ramps a figure never wears.
const RACE_SKINS = ["fur", "scale"];
const skip = new Set((flags.skip || "").split(",").filter(Boolean));
const entries = ramps.filter((r) => (!RACE_SKINS.includes(r.name) || r.name === flags.skin) && !skip.has(r.name)).flatMap((r) => r.cols.map((c) => ({ ramp: r.name, c: rgb(c) })));

const img = sharp(inPath).ensureAlpha();
const meta = await img.metadata();
// Trim transparent margins first so the figure fills the height.
const trimmed = await img.trim({ threshold: 1 }).toBuffer();
// a median on the full-size picture removes generator grain (which would flip between ramps) and keeps edges
const MEDIAN = Number(flags.median || 0);
const clean = MEDIAN ? await sharp(trimmed).median(MEDIAN).toBuffer() : trimmed;
const small = await sharp(clean).resize({ height: H, kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
const w = small.info.width, h = small.info.height, px = small.data;
const orig = Uint8Array.from(px); // the picture before quantizing, for shading by lightness later

const used = {};
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const i = (y * w + x) * 4;
  if (px[i + 3] < 110) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
  const head = y < h * HEAD;
  const r = px[i], g = px[i + 1], b = px[i + 2];
  // fur and skin share light peach tones: only a clearly saturated pixel may take a light fur step
  const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, Math.max(r, g, b));
  // hue in degrees: the tunic is the only green a hero wears, so a clearly green pixel is tunic
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn || 1;
  const hue = mx === r ? (60 * ((g - b) / dl) + 360) % 360 : mx === g ? 60 * ((b - r) / dl) + 120 : 60 * ((r - g) / dl) + 240;
  const green = TUNIC_OK && sat > 0.1 && hue > 65 && hue < 170 && !(flags.skin === "scale" && hue > 150);
  let best = null, bd = Infinity;
  for (const e of entries) {
    const inNoHair = NOHAIR && x >= NOHAIR[0] * w && x < NOHAIR[2] * w && y >= NOHAIR[1] * h && y < NOHAIR[3] * h;
    const inHairBox = HAIRBOX && x >= HAIRBOX[0] * w && x < HAIRBOX[2] * w && y >= HAIRBOX[1] * h && y < HAIRBOX[3] * h;
    if ((head || inHairBox) && e.ramp === "leather" && !inNoHair) continue;
    if (inNoHair && e.ramp === "cloak") continue;
    if (head && flags.headcloak === "0" && e.ramp === "cloak") continue;
    if (head && e.ramp === "gold") continue;
    if (green && e.ramp !== "tunic") continue;
    // the darkest skin steps on a head are really brown hair (chestnut sits right next to skin shadow)
    if (head && e.ramp === "skin" && (e.c[0] + e.c[1] + e.c[2]) < 470 && entries.some((x) => x.ramp === "hair")) continue;
    if (e.ramp === "fur" && sat < FURSAT && (e.c[0] + e.c[1] + e.c[2]) > 450) continue;
    if (head && HEADSKIP.has(e.ramp)) continue;
    if (e.ramp === "hair" && inNoHair) continue;
    if (e.ramp === "steel" && STEELBOX && !(x >= STEELBOX[0] * w && x < STEELBOX[2] * w && y >= STEELBOX[1] * h && y < STEELBOX[3] * h)) continue;
    if (!head && !inHairBox && e.ramp === "hair") continue;
    const [pr, pg, pb] = e.c, rm = (r + pr) / 2, dr = r - pr, dg = g - pg, db = b - pb;
    const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bd) { bd = d; best = e; }
  }
  [px[i], px[i + 1], px[i + 2]] = best.c; px[i + 3] = 255;
  used[best.ramp] = (used[best.ramp] || 0) + 1;
}

// Light hair steps that sit mostly among skin are really skin (cheek shading, lips): move them to the nearest
// skin step, so recolouring hair never paints freckles on the face. Dark steps (brows, lashes) stay.
const rampAt = new Array(w * h).fill(null);
const key = (i) => (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
const byColor = new Map(entries.map((e) => [(e.c[0] << 16) | (e.c[1] << 8) | e.c[2], e]));
for (let p = 0; p < w * h; p++) if (px[p * 4 + 3]) rampAt[p] = byColor.get(key(p * 4)) ?? null;
const hairRamp = (ramps.find((r) => r.name === "hair")?.cols ?? []).map(rgb);
const skins = entries.filter((e) => e.ramp === "skin" || e.ramp === "blush");
const faceDark = entries.filter((e) => e.ramp === "ink" || e.ramp === "skin" || e.ramp === "blush");
let moved = 0;
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const p = y * w + x, e = rampAt[p];
  if (!e || e.ramp !== "hair") continue;
  const step = hairRamp.findIndex((c) => c[0] === e.c[0] && c[1] === e.c[1] && c[2] === e.c[2]);
  let skin = 0, hair = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const q = rampAt[(y + dy) * w + (x + dx)];
    if (!q || x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
    if (q.ramp === "skin") skin++; else if (q.ramp === "hair") hair++;
  }
  // light steps among skin are shading; dark steps deep inside the face are mouth and nose lines
  if (step >= 2 ? (skin < hair * 1.3 || skin < 6) : skin < 13) continue;
  const i = p * 4;
  const pool = step >= 2 ? skins : faceDark;
  let best = pool[0], bd = Infinity;
  for (const k of pool) { const d = (k.c[0] - px[i]) ** 2 + (k.c[1] - px[i + 1]) ** 2 + (k.c[2] - px[i + 2]) ** 2; if (d < bd) { bd = d; best = k; } }
  [px[i], px[i + 1], px[i + 2]] = best.c; moved++;
}
used.movedToSkin = moved;

// Parts by majority: each pixel first got its nearest colour, which splits one textured surface (a lock of hair,
// a tunic) across several ramps. Broad surfaces are regions, so a pixel of a broad part takes the part most of
// its neighbours have (ink lines, eyes, metal and blush are details and keep their own), then the step of that
// part's ramp closest to its original lightness. Recolouring then changes whole regions, never a few specks.
const BROAD = new Set(["hair", "fur", "skin", "tunic", "cloak", "leather", "cloth", "scale"]);
const rampCols = Object.fromEntries(ramps.map((r) => [r.name, r.cols.map(rgb)]));
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
let reparted = 0;
{
  const partAt = new Array(w * h).fill(null);
  for (let p = 0; p < w * h; p++) if (px[p * 4 + 3]) partAt[p] = byColor.get(key(p * 4))?.ramp ?? null;
  const R = Number(flags.partr || 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, me = partAt[p];
    if (!me || !BROAD.has(me)) continue;
    const count = new Map(); let n = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const q = partAt[yy * w + xx];
      if (!q || !BROAD.has(q)) continue;
      count.set(q, (count.get(q) ?? 0) + 1); n++;
    }
    let best = me, bc = count.get(me) ?? 0;
    for (const [k, c] of count) if (c > bc) { best = k; bc = c; }
    if (best === me || bc < n * 0.6) continue;
    // the region rules still hold: hair stays above the head line (or in a hair box), never leather on the head
    const head = y < h * HEAD;
    const inHairBox = HAIRBOX && x >= HAIRBOX[0] * w && x < HAIRBOX[2] * w && y >= HAIRBOX[1] * h && y < HAIRBOX[3] * h;
    if (best === "hair" && !head && !inHairBox) continue;
    if (best === "leather" && head && !inHairBox) continue;
    if (!rampCols[best] || !entries.some((e) => e.ramp === best)) continue;
    const i = p * 4, L = lum(orig[i], orig[i + 1], orig[i + 2]);
    let step = rampCols[best][0], bd = Infinity;
    for (const c of rampCols[best]) { const d = Math.abs(lum(c[0], c[1], c[2]) - L); if (d < bd) { bd = d; step = c; } }
    [px[i], px[i + 1], px[i + 2]] = step; reparted++;
  }
}
used.reparted = reparted;

// Speckle: a tone halfway between two steps of a ramp flips pixel by pixel (a near checkerboard). On broad
// surfaces (skin, scales, cloth) each pixel takes the rounded average step of its 3x3 neighbours on the same
// ramp, which turns the checkerboard into flat cel shading. Hair, ink, metal and eyes keep their detail.
const SMOOTH = new Set(["skin", "fur", "scale", "tunic", "cloth", "cloak", "leather"]);
const stepOf = new Map(); // colour -> [ramp, step]
for (const r of ramps) r.cols.forEach((c, i) => stepOf.set(parseInt(c, 16), [r.name, i]));
let calmed = 0;
{
  const copy = Uint8Array.from(px);
  const at = (x, y) => { const j = (y * w + x) * 4; return copy[j + 3] ? stepOf.get((copy[j] << 16) | (copy[j + 1] << 8) | copy[j + 2]) : undefined; };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const me = at(x, y);
    if (!me || !SMOOTH.has(me[0])) continue;
    let sum = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = at(x + dx, y + dy); if (q && q[0] === me[0]) { sum += q[1]; n++; } }
    if (n < 6) continue; // edges of a shape keep their own step
    const step = Math.floor(sum / n + 0.5);
    if (step === me[1]) continue;
    const c = parseInt(ramps.find((r) => r.name === me[0]).cols[step], 16), i = (y * w + x) * 4;
    px[i] = c >> 16; px[i + 1] = (c >> 8) & 255; px[i + 2] = c & 255; calmed++;
  }
}
used.calmed = calmed;

fs.mkdirSync(dirname(outPath), { recursive: true });
await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toFile(outPath);
const prev = flags.preview; // --preview=<file> writes an enlarged check image
if (prev) await sharp(px, { raw: { width: w, height: h, channels: 4 } }).resize(w * SCALE, h * SCALE, { kernel: "nearest" })
  .flatten({ background: "#f4ecd8" }).png().toFile(prev);
console.log(`${outPath} ${w}x${h} (from ${meta.width}x${meta.height})`, used);
