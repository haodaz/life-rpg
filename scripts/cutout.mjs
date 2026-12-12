// node cutout.mjs in.png out.webp : removes the edge-connected near-white background, soft edge, trims.
import sharp from "sharp";
const [inp, out] = process.argv.slice(2);
const { data, info } = await sharp(inp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const idx = (x, y) => (y * w + x) * 4;
const whiteish = (i, t) => data[i] > t && data[i + 1] > t && data[i + 2] > t;
const bg = new Uint8Array(w * h);
const stack = [];
for (let x = 0; x < w; x++) { stack.push(x, 0, x, h - 1); }
for (let y = 0; y < h; y++) { stack.push(0, y, w - 1, y); }
while (stack.length) {
  const y = stack.pop(), x = stack.pop();
  if (x < 0 || y < 0 || x >= w || y >= h || bg[y * w + x]) continue;
  if (!whiteish(idx(x, y), 236)) continue;
  bg[y * w + x] = 1;
  stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
}
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const i = idx(x, y);
  if (bg[y * w + x]) { data[i + 3] = 0; continue; }
  // soften pixels touching the background
  let n = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && bg[yy * w + xx]) n++; }
  if (n && whiteish(i, 215)) data[i + 3] = 110;
}
await sharp(data, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 0 }).resize({ height: 1300, withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 90 }).toFile(out);
console.log("ok", out);
