// Build an in-game chibi sprite sheet from concept images drawn on flat magenta. Local only, no API calls.
//   node scripts/build_sprite_sheet.mjs art/sprites/<name>.sheet.json
// Spec: { name, frameW, frameH, figureH, idle: {src, mirror, cols?, index?}, run?: {src, cols, rows, mirror, fps} }
// Output: art/sprites/<name>.png + .json in the same layout pxl emits (frames + meta.frameTags), which
// `npm run build:assets` copies to public/assets/generated and gives a normal map.
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const specPath = process.argv[2];
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const { name, frameW: FW, frameH: FH, figureH } = spec;
const GROUND = FH - 2; // feet rest on this row; the engine anchors sprites ~1.5px above the frame bottom

const palSrc = fs.readFileSync(join(root, 'lib/voxel/Palette.ts'), 'utf8');
const palette = [...new Set([...palSrc.matchAll(/0x([0-9a-f]{6})/gi)].map((m) => m[1].toLowerCase()))]
  .map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);

async function loadKeyed(file) {
  const { data, info } = await sharp(join(root, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], spill = Math.min(r, b) - g;
    if (spill > 70) { data[i + 3] = 0; continue; }
    if (spill > 12) { const k = spill * 0.85; data[i] = r - k; data[i + 2] = b - k; }
  }
  if (keyWhite.has(file)) {
    // Some generated sheets leave a flat white floor band under the magenta. Flood out from the keyed
    // backdrop through near-white pixels only: a white figure is closed in by its outline, so it stays.
    const W = info.width, n = W * info.height;
    const white = (p) => { const i = p * 4; return data[i] > 228 && data[i + 1] > 228 && data[i + 2] > 228 && Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) < 18; };
    const seen = new Uint8Array(n), stack = [];
    for (let p = 0; p < n; p++) if (data[p * 4 + 3] === 0) { seen[p] = 1; stack.push(p); }
    // The band also touches the image border where no magenta is.
    for (let x = 0; x < W; x++) for (const p of [x, n - W + x]) if (!seen[p] && white(p)) { seen[p] = 1; data[p * 4 + 3] = 0; stack.push(p); }
    while (stack.length) {
      const p = stack.pop(), x = p % W;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q < 0 || q >= n || seen[q] || !white(q)) continue;
        seen[q] = 1; data[q * 4 + 3] = 0; stack.push(q);
      }
    }
  }
  if (thinCut.has(file)) {
    // A floor line drawn under the figures joins them into one blob: clear every opaque run that is at most
    // a few pixels tall (at 2K such a run is far below one sprite pixel anyway).
    const W = info.width, H = info.height, T = thinCut.get(file);
    for (let x = 0; x < W; x++) {
      let y = 0;
      while (y < H) {
        if (data[(y * W + x) * 4 + 3] === 0) { y++; continue; }
        let y2 = y;
        while (y2 < H && data[(y2 * W + x) * 4 + 3] !== 0) y2++;
        if (y2 - y <= T) for (let k = y; k < y2; k++) data[(k * W + x) * 4 + 3] = 0;
        y = y2;
      }
    }
  }
  return { data, w: info.width, h: info.height };
}
const keyWhite = new Set();
const thinCut = new Map();

function bbox(img, x0, y0, x1, y1) {
  let minX = x1, maxX = x0 - 1, minY = y1, maxY = y0 - 1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (img.data[(y * img.w + x) * 4 + 3] === 0) continue;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Keep only the largest connected blob inside a region (plus loose bits within its box) and return its
// bbox. Removes grid lines, frame numbers and neighbours' stray parts that image models add to sheets.
function isolateFigure(img, x0, y0, x1, y1) {
  const S = 4, gw = Math.ceil((x1 - x0) / S), gh = Math.ceil((y1 - y0) / S);
  const occ = new Uint8Array(gw * gh);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (img.data[(y * img.w + x) * 4 + 3]) occ[Math.floor((y - y0) / S) * gw + Math.floor((x - x0) / S)] = 1;
  const label = new Int32Array(gw * gh);
  const blobs = [];
  for (let p0 = 0; p0 < gw * gh; p0++) {
    if (!occ[p0] || label[p0]) continue;
    const blob = { id: blobs.length + 1, n: 0, minX: gw, maxX: 0, minY: gh, maxY: 0 };
    const q = [p0];
    label[p0] = blob.id;
    while (q.length) {
      const p = q.pop(), x = p % gw, y = (p - x) / gw;
      blob.n++; blob.minX = Math.min(blob.minX, x); blob.maxX = Math.max(blob.maxX, x); blob.minY = Math.min(blob.minY, y); blob.maxY = Math.max(blob.maxY, y);
      for (const n of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, p - gw, p + gw]) {
        if (n < 0 || n >= gw * gh || !occ[n] || label[n]) continue;
        label[n] = blob.id; q.push(n);
      }
    }
    blobs.push(blob);
  }
  if (blobs.length === 0) return bbox(img, x0, y0, x1, y1);
  const pick = blobs.reduce((a, c) => (c.n > a.n ? c : a));
  const drop = new Set();
  for (const bl of blobs) {
    if (bl === pick) continue;
    const inside = bl.minX >= pick.minX && bl.maxX <= pick.maxX && bl.minY >= pick.minY && bl.maxY <= pick.maxY;
    // Hairline shapes are grid lines the generator drew between frames, wherever they sit.
    const bw = bl.maxX - bl.minX + 1, bh = bl.maxY - bl.minY + 1;
    const line = (bw <= 2 && bh >= 8) || (bh <= 2 && bw >= 8);
    if (!inside || line) drop.add(bl.id);
  }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (drop.has(label[Math.floor((y - y0) / S) * gw + Math.floor((x - x0) / S)])) img.data[(y * img.w + x) * 4 + 3] = 0;
  }
  return bbox(img, x0, y0, x1, y1);
}

// Horizontal anchor = centre of the head (top 40% of the figure), which stays steady through a run cycle.
function headCenterX(img, b) {
  let sum = 0, n = 0;
  for (let y = b.minY; y < b.minY + b.h * 0.4; y++) for (let x = b.minX; x <= b.maxX; x++) {
    if (img.data[(y * img.w + x) * 4 + 3]) { sum += x; n++; }
  }
  return sum / n;
}

function quantize(px, w, h) {
  for (let i = 0; i < w * h * 4; i += 4) {
    if (px[i + 3] < 128) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
    const r = px[i], g = px[i + 1], b = px[i + 2];
    let best = 0, bd = Infinity;
    for (let k = 0; k < palette.length; k++) {
      const [pr, pg, pb] = palette[k], rm = (r + pr) / 2, dr = r - pr, dg = g - pg, db = b - pb;
      const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
      if (d < bd) { bd = d; best = k; }
    }
    [px[i], px[i + 1], px[i + 2]] = palette[best]; px[i + 3] = 255;
  }
  return px;
}

// Cut one figure out, scale it, and place it in a frame so the head centre and ground line are stable.
async function makeFrame(img, b, scale, groundSrcY, mirror) {
  const cut = await sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } })
    .extract({ left: b.minX, top: b.minY, width: b.w, height: b.h })
    .resize({ width: Math.max(1, Math.round(b.w * scale)), height: Math.max(1, Math.round(b.h * scale)), kernel: 'lanczos3', fit: 'fill' })
    .raw().toBuffer({ resolveWithObject: true });
  const cw = cut.info.width, ch = cut.info.height;
  // `anchor: "center"` (wide creatures such as dragons) centres the whole figure; the default anchors
  // the head, which keeps a running character steady.
  const headX = (spec.anchor === 'center' ? b.w / 2 : headCenterX(img, b) - b.minX) * scale;
  const left = Math.round(FW / 2 - headX);
  const top = Math.round(GROUND - (groundSrcY - b.minY) * scale);
  const frame = Buffer.alloc(FW * FH * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const fx = left + x, fy = top + y;
    if (fx < 0 || fx >= FW || fy < 0 || fy >= FH) continue;
    cut.data.copy(frame, (fy * FW + fx) * 4, (y * cw + x) * 4, (y * cw + x) * 4 + 4);
  }
  quantize(frame, FW, FH);
  if (!mirror) return frame;
  const out = Buffer.alloc(frame.length);
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) frame.copy(out, (y * FW + (FW - 1 - x)) * 4, (y * FW + x) * 4, (y * FW + x) * 4 + 4);
  return out;
}

// Breathing: everything above the knees sinks 1px, feet stay planted.
function breathe(frame) {
  const out = Buffer.from(frame), cut = GROUND - 14;
  for (let y = cut; y >= 1; y--) frame.copy(out, y * FW * 4, (y - 1) * FW * 4, y * FW * 4);
  out.fill(0, 0, FW * 4);
  return out;
}

const frames = []; // { name, buf, ms }
const tags = [];

// One standing figure (plus a breathing frame). `cols`/`rows`/`index` cut it out of a design sheet;
// `components: N` separates unevenly spaced figures by connected blobs instead of equal cells.
async function addIdle(tag, cfg) {
  if (cfg.keyWhite) keyWhite.add(cfg.src);
  if (cfg.thinCut) thinCut.set(cfg.src, cfg.thinCut);
  const img = await loadKeyed(cfg.src);
  if (cfg.clearLines) clearGridLines(img);
  const cols = cfg.cols ?? 1;
  const rows = cfg.rows ?? 1;
  const index = cfg.index ?? 0;
  const cx = index % cols, cy = Math.floor(index / cols), cellH = img.h / rows;
  // `keepBottom` (0..1 of the cell) trims a drawn ground line or stray marks under the feet.
  const y1 = Math.round(cy * cellH + cellH * (cfg.keepBottom ?? 1));
  let b = bbox(img, Math.round((cx * img.w) / cols), Math.round(cy * cellH), Math.round(((cx + 1) * img.w) / cols), y1);
  // `keepTop` (0..1 of the cell) clears everything above it: smudged labels the generator left over heads.
  if (cfg.keepTop) {
    const yTop = Math.round(cy * cellH + cellH * cfg.keepTop);
    for (let i = 3; i < yTop * img.w * 4; i += 4) img.data[i] = 0;
  }
  // `isolate: true` — equal cells widened a little, keeping only the largest blob found there. For sheets
  // where neighbouring figures touch (so blob counting fails) but each still dominates its own cell.
  if (cfg.isolate) {
    for (let i = y1 * img.w * 4 + 3; i < img.data.length; i += 4) img.data[i] = 0;
    const cw = img.w / cols, ext = cw * (cfg.widen ?? 0.1);
    b = isolateFigure(img, Math.max(0, Math.round(cx * cw - ext)), Math.round(cy * cellH), Math.min(img.w, Math.round((cx + 1) * cw + ext)), y1);
  }
  // `components: N` — figures on a design sheet are not evenly spaced, so instead of equal cells take the
  // N largest connected blobs (left to right), pick `index`, and erase the other figures from the image.
  if (cfg.components) {
    for (let i = y1 * img.w * 4 + 3; i < img.data.length; i += 4) img.data[i] = 0;
    const S = 4, gw = Math.ceil(img.w / S), gh = Math.ceil(img.h / S);
    const occ = new Uint8Array(gw * gh);
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.data[(y * img.w + x) * 4 + 3]) occ[Math.floor(y / S) * gw + Math.floor(x / S)] = 1;
    const label = new Int32Array(gw * gh);
    const blobs = [];
    for (let p0 = 0; p0 < gw * gh; p0++) {
      if (!occ[p0] || label[p0]) continue;
      const id = blobs.length + 1, q = [p0];
      const blob = { id, n: 0, minX: gw, maxX: 0, minY: gh, maxY: 0 };
      label[p0] = id;
      while (q.length) {
        const p = q.pop(), x = p % gw, y = (p - x) / gw;
        blob.n++; blob.minX = Math.min(blob.minX, x); blob.maxX = Math.max(blob.maxX, x); blob.minY = Math.min(blob.minY, y); blob.maxY = Math.max(blob.maxY, y);
        for (const n of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, p - gw, p + gw]) {
          if (n < 0 || n >= gw * gh || !occ[n] || label[n]) continue;
          label[n] = id; q.push(n);
        }
      }
      blobs.push(blob);
    }
    const main = [...blobs].sort((a, c) => c.n - a.n).slice(0, cfg.components).sort((a, c) => a.minX - c.minX);
    const pick = main[index];
    const others = new Set(main.filter((m) => m !== pick).map((m) => m.id));
    // Small loose bits (drips, sparks) stay only if they sit inside the chosen figure's box.
    const pad = 6;
    for (const bl of blobs) {
      if (bl === pick || others.has(bl.id)) continue;
      const inside = bl.minX >= pick.minX - pad && bl.maxX <= pick.maxX + pad && bl.minY >= pick.minY - pad && bl.maxY <= pick.maxY + pad;
      if (!inside) others.add(bl.id);
    }
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      if (others.has(label[Math.floor(y / S) * gw + Math.floor(x / S)])) img.data[(y * img.w + x) * 4 + 3] = 0;
    }
    b = bbox(img, Math.max(0, (pick.minX - pad) * S), Math.max(0, (pick.minY - pad) * S), Math.min(img.w, (pick.maxX + pad + 1) * S), Math.min(img.h, (pick.maxY + pad + 1) * S));
  }
  const scale = figureH / b.h;
  const base = await makeFrame(img, b, scale, b.maxY, cfg.mirror);
  const down = breathe(base);
  tags.push({ name: tag, from: frames.length, to: frames.length + 1, direction: 'forward' });
  const ms = cfg.ms ?? 1300;
  frames.push({ name: `${tag}_0`, buf: base, ms }, { name: `${tag}_1`, buf: down, ms });
}

// A grid of animation frames (run cycle).
// Grid lines some generated run sheets draw between cells: a column (or row) that is dark and opaque over most
// of the sheet is a line, never a figure, so it is cleared before the cells are cut.
function clearGridLines(img) {
  const dark = (x, y) => {
    if (x < 0 || y < 0 || x >= img.w || y >= img.h) return false;
    const i = (y * img.w + x) * 4;
    return img.data[i + 3] > 0 && img.data[i] + img.data[i + 1] + img.data[i + 2] < 210;
  };
  const clear = (x, y) => { img.data[(y * img.w + x) * 4 + 3] = 0; };
  // Thin: dark here but not 10 px to either side (generated lines are up to ~8 px). Dark clothes are wide, so they never count.
  for (let x = 0; x < img.w; x++) {
    let n = 0;
    for (let y = 0; y < img.h; y++) if (dark(x, y) && !dark(x - 10, y) && !dark(x + 10, y)) n++;
    if (n > img.h * 0.45) for (let y = 0; y < img.h; y++) if (dark(x, y) && !dark(x - 10, y) && !dark(x + 10, y)) clear(x, y);
  }
  for (let y = 0; y < img.h; y++) {
    let n = 0;
    for (let x = 0; x < img.w; x++) if (dark(x, y) && !dark(x, y - 10) && !dark(x, y + 10)) n++;
    if (n > img.w * 0.45) for (let x = 0; x < img.w; x++) if (dark(x, y) && !dark(x, y - 10) && !dark(x, y + 10)) clear(x, y);
  }
}

async function addRun(tag, cfg) {
  if (cfg.keyWhite) keyWhite.add(cfg.src); // white gutters between cells (some generated sheets)
  const img = await loadKeyed(cfg.src);
  clearGridLines(img);
  const { cols, rows, fps } = cfg;
  const cw = img.w / cols, ch = img.h / rows;
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    cells.push({ r, b: isolateFigure(img, Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch)) });
  }
  const heights = cells.map((c) => c.b.h).sort((a, b) => a - b);
  const scale = (figureH * (cfg.heightRatio ?? 0.97)) / heights[heights.length >> 1];
  const groundByRow = Array.from({ length: rows }, (_, r) => Math.max(...cells.filter((c) => c.r === r).map((c) => c.b.maxY)));
  tags.push({ name: tag, from: frames.length, to: frames.length + cells.length - 1, direction: 'forward' });
  // `skip: [i, ...]` drops frames the generator spoiled (stray grid lines, wrong pose).
  const keep = cells.map((_, i) => i).filter((i) => !(cfg.skip ?? []).includes(i));
  tags[tags.length - 1].to = frames.length + keep.length - 1;
  for (const i of keep) {
    frames.push({ name: `${tag}_${i}`, buf: await makeFrame(img, cells[i].b, scale, groundByRow[cells[i].r], cfg.mirror), ms: Math.round(1000 / fps) });
  }
}

// A sheet is either one facing (`idle` + optional `run`, tags Idle / Run) or several facings
// (`clips: [{ name, idle, run }]`, tags Idle_<name> / Run_<name>) for directional sprites.
if (spec.clips) {
  for (const clip of spec.clips) {
    await addIdle(`Idle_${clip.name}`, clip.idle);
    if (clip.run) await addRun(`Run_${clip.name}`, clip.run);
  }
} else {
  await addIdle('Idle', spec.idle);
  if (spec.run) await addRun('Run', spec.run);
}

// Pack: one row per clip-agnostic grid, 1px padding like pxl's `pad: 1`.
const PER_ROW = spec.perRow ?? 4, PAD = 1;
const sheetW = PER_ROW * (FW + PAD) - PAD, sheetRows = Math.ceil(frames.length / PER_ROW), sheetH = sheetRows * (FH + PAD) - PAD;
const json = { frames: {}, meta: { app: 'drago build_sprite_sheet', image: `${name}.png`, format: 'RGBA8888', size: { w: sheetW, h: sheetH }, scale: '1', frameTags: tags } };
const comps = frames.map((f, i) => {
  const x = (i % PER_ROW) * (FW + PAD), y = Math.floor(i / PER_ROW) * (FH + PAD);
  json.frames[f.name] = { frame: { x, y, w: FW, h: FH }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: FW, h: FH }, sourceSize: { w: FW, h: FH }, duration: f.ms };
  return { input: f.buf, raw: { width: FW, height: FH, channels: 4 }, left: x, top: y };
});
const outDir = dirname(specPath);
await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comps).png().toFile(join(outDir, `${name}.png`));
fs.writeFileSync(join(outDir, `${name}.json`), JSON.stringify(json, null, 2));
console.log(`${name}: ${frames.length} frames ${FW}x${FH} -> ${sheetW}x${sheetH}`);
