// Split a five-view turnaround (on magenta) into five single-figure images by connected shapes, so a tail
// or a wing that reaches into the neighbouring fifth is kept whole instead of being sliced at the column.
//   node scripts/split_turnaround.mjs <turnaround.jpg> <outPrefix>   -> <outPrefix>_0.png ... _4.png
import sharp from 'sharp';

const [src, prefix] = process.argv.slice(2);
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const solid = (i) => { const r = data[i], g = data[i + 1], b = data[i + 2]; return !(Math.min(r, b) - g > 70); };
// Occupancy on a coarse grid, then connected blobs (8-neighbour, so thin tails stay attached).
const S = 4, gw = Math.ceil(W / S), gh = Math.ceil(H / S);
const occ = new Uint8Array(gw * gh);
for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (solid((y * W + x) * 4)) occ[Math.floor(y / S) * gw + Math.floor(x / S)] = 1;
const label = new Int32Array(gw * gh);
const blobs = [];
for (let p0 = 0; p0 < gw * gh; p0++) {
  if (!occ[p0] || label[p0]) continue;
  const b = { id: blobs.length + 1, n: 0, minX: gw, maxX: 0, minY: gh, maxY: 0, sx: 0 };
  const q = [p0];
  label[p0] = b.id;
  while (q.length) {
    const p = q.pop(), x = p % gw, y = (p - x) / gw;
    b.n++; b.sx += x; b.minX = Math.min(b.minX, x); b.maxX = Math.max(b.maxX, x); b.minY = Math.min(b.minY, y); b.maxY = Math.max(b.maxY, y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
      const n = ny * gw + nx;
      if (occ[n] && !label[n]) { label[n] = b.id; q.push(n); }
    }
  }
  blobs.push(b);
}
// The five largest shapes are the five views; small loose bits join the view whose box contains them.
const views = [...blobs].sort((a, c) => c.n - a.n).slice(0, 5).sort((a, c) => a.sx / a.n - c.sx / c.n);
if (views.length < 5 || views[4].n < views[0].n * 0.25) {
  // Some views touch (wings, many tails): cut between neighbours at the thinnest column near each fifth.
  const col = new Float64Array(W);
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x++) if (solid((y * W + x) * 4)) col[x]++;
  const cuts = [0];
  for (let k = 1; k < 5; k++) {
    const c0 = Math.round((k * W) / 5), r = Math.round(W / 12);
    let best = c0;
    for (let x = c0 - r; x <= c0 + r; x++) if (col[x] < col[best]) best = x;
    cuts.push(best);
  }
  cuts.push(W);
  for (let i = 0; i < 5; i++) {
    const x0 = cuts[i], x1 = cuts[i + 1];
    let minY = H, maxY = 0;
    for (let y = 0; y < H; y += 2) for (let x = x0; x < x1; x += 2) if (solid((y * W + x) * 4)) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const y0 = Math.max(0, minY - 16), y1 = Math.min(H, maxY + 16);
    await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).png().toFile(`${prefix}_${i}.png`);
  }
  console.log(`split ${src}: 5 views by thinnest columns (figures touch)`);
  process.exit(0);
}
const owner = new Map();
for (const b of blobs) {
  const v = views.find((vv) => vv === b) ?? views.find((vv) => b.minX >= vv.minX - 2 && b.maxX <= vv.maxX + 2 && b.minY >= vv.minY - 2 && b.maxY <= vv.maxY + 2);
  if (v) owner.set(b.id, v.id);
}
for (let i = 0; i < 5; i++) {
  const v = views[i];
  const pad = 8;
  const x0 = Math.max(0, (v.minX - pad) * S), y0 = Math.max(0, (v.minY - pad) * S);
  const x1 = Math.min(W, (v.maxX + pad + 1) * S), y1 = Math.min(H, (v.maxY + pad + 1) * S);
  const out = Buffer.alloc((x1 - x0) * (y1 - y0) * 4);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const si = (y * W + x) * 4, di = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
    const mine = owner.get(label[Math.floor(y / S) * gw + Math.floor(x / S)]) === v.id;
    if (mine) data.copy(out, di, si, si + 4);
    else { out[di] = 255; out[di + 1] = 0; out[di + 2] = 255; out[di + 3] = 255; }
  }
  await sharp(out, { raw: { width: x1 - x0, height: y1 - y0, channels: 4 } }).png().toFile(`${prefix}_${i}.png`);
}
console.log(`split ${src}: 5 views`);
