// Turns the painted monster cards (public/art/monster-*.jpg) into pixel cut-outs for the battle stage
// (public/monsters/<name>.png): crop the gold frame, flood-fill the cream background from the edges to clear it,
// trim, shrink to a pixel height near the hero standees and reduce the colours so they read as pixel art.
// Usage: node scripts/pixelize_monsters.mjs [names...]   (no names: all)
import sharp from "sharp";
import { readdirSync, mkdirSync } from "node:fs";
import path from "node:path";

const SRC = "public/art", OUT = "public/monsters";
const TARGET_H = 112; // pixel height of a monster (hero standees are ~120)
mkdirSync(OUT, { recursive: true });

const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(SRC).filter((f) => /^monster-.*\.jpg$/.test(f)).map((f) => f.replace(/^monster-|\.jpg$/g, ""));

// Cards whose figure sits in a scene or an inner frame: a crop box (fractions) and a flood that follows soft gradients.
const SPECIAL = {
  goblin: { box: [0.249, 0.13, 0.761, 0.866], step: 14, tol: 170 },
  hydra: { box: [0.045, 0.045, 0.955, 0.985], step: 5, tol: 28 },
  kraken: { box: [0.07, 0.12, 0.93, 0.93], step: 10, tol: 140 },
};

async function cutout(file, insetFrac, tol, sp) {
  const meta = await sharp(file).metadata();
  const inset = Math.round(meta.width * insetFrac); // the gold frame and its margin
  const rect = sp ? { left: Math.round(sp.box[0] * meta.width), top: Math.round(sp.box[1] * meta.height), width: Math.round((sp.box[2] - sp.box[0]) * meta.width), height: Math.round((sp.box[3] - sp.box[1]) * meta.height) } : { left: inset, top: inset, width: meta.width - 2 * inset, height: meta.height - 2 * inset };
  const { data, info } = await sharp(file).extract(rect).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // the background colour: the median of the border pixels
  const border = [];
  for (let x = 0; x < W; x++) { border.push(x, x + (H - 1) * W); }
  for (let y = 0; y < H; y++) { border.push(y * W, y * W + W - 1); }
  const med = [0, 1, 2].map((c) => { const v = border.map((i) => data[i * 4 + c]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const near = (i) => Math.abs(data[i * 4] - med[0]) + Math.abs(data[i * 4 + 1] - med[1]) + Math.abs(data[i * 4 + 2] - med[2]) <= tol;
  const diff = (i, j) => Math.abs(data[i * 4] - data[j * 4]) + Math.abs(data[i * 4 + 1] - data[j * 4 + 1]) + Math.abs(data[i * 4 + 2] - data[j * 4 + 2]);
  const step = (i, j) => diff(i, j) <= sp.step;
  const loose = (j) => { const l = data[j * 4] + data[j * 4 + 1] + data[j * 4 + 2]; return l > 3 * 150 || Math.abs(data[j * 4] - med[0]) + Math.abs(data[j * 4 + 1] - med[1]) + Math.abs(data[j * 4 + 2] - med[2]) <= sp.tol; };
  // flood fill from every border pixel through background-coloured pixels
  const clear = new Uint8Array(W * H);
  const stack = sp ? border.slice() : border.filter((i) => near(i));
  for (const i of stack) clear[i] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i / W) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j >= 0 && !clear[j] && (sp ? step(i, j) && loose(j) : near(j))) { clear[j] = 1; stack.push(j); }
    }
  }
  // drop specks (frame corners, signatures): keep only pieces bigger than 0.4% of the picture
  const comp = new Int32Array(W * H).fill(-1);
  for (let s0 = 0; s0 < W * H; s0++) {
    if (clear[s0] || comp[s0] >= 0) continue;
    const piece = [s0]; comp[s0] = s0;
    for (let k = 0; k < piece.length; k++) {
      const i = piece[k], x = i % W, y = (i / W) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !clear[j] && comp[j] < 0) { comp[j] = s0; piece.push(j); }
    }
    if (piece.length < W * H * 0.004) for (const i of piece) clear[i] = 1;
  }
  let x0 = W, y0 = H, x1 = 0, y1 = 0, kept = 0;
  for (let i = 0; i < W * H; i++) {
    if (clear[i]) { data[i * 4 + 3] = 0; continue; }
    kept++;
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { data, info, x0, y0, x1, y1, kept: kept / (W * H) };
}

for (const name of names) {
  const file = path.join(SRC, `monster-${name}.jpg`);
  // some cards have a wider frame or a shaded tile: crop deeper and match looser until the figure stands alone
  let r;
  for (const [ins, tol] of [[0.055, 60], [0.09, 75], [0.13, 95], [0.16, 120]]) {
    r = await cutout(file, ins, tol, SPECIAL[name]);
    if (SPECIAL[name]) break;
    if (r.kept < 0.62) break;
  }
  const { data, info, x0, y0, x1, y1 } = r;
  const cut = sharp(data, { raw: info }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 });
  const small = await cut.resize({ height: TARGET_H, kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
  // hard alpha (no soft fringe) so it stays crisp when drawn with nearest-neighbour filtering
  for (let i = 3; i < small.data.length; i += 4) small.data[i] = small.data[i] > 140 ? 255 : 0;
  await sharp(small.data, { raw: small.info }).png({ palette: true, colours: 40, dither: 0 }).toFile(path.join(OUT, `${name}.png`));
  console.log(name, `${small.info.width}x${small.info.height}`);
}
