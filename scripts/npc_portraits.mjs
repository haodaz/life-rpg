// Cut dialogue portraits out of the generated chibi concept sheets (figures on flat magenta): no new image calls.
//   node scripts/npc_portraits.mjs   -> public/art/npc-<name>.webp
import sharp from "sharp";

const jobs = [
  ...["farmer", "baker", "grandpa", "florist", "clerk"].map((name, i) => ({ name, src: "art/concepts/villagers.jpg", cols: 5, index: i })),
  { name: "dragon", src: "art/concepts/dragon.jpg", cols: 2, index: 0 },
  { name: "look-1", src: "art/concepts/hero_m_turn.jpg", cols: 5, index: 0 },
  { name: "look-2", src: "art/concepts/hero_f_turn.jpg", cols: 5, index: 0 },
];
for (const j of jobs) {
  const meta = await sharp(j.src).metadata();
  const w = Math.floor(meta.width / j.cols);
  const { data, info } = await sharp(j.src).extract({ left: j.index * w, top: 0, width: w, height: meta.height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], spill = Math.min(r, b) - g;
    if (spill > 70) { data[i + 3] = 0; continue; }
    if (spill > 12) { const k = spill * 0.85; data[i] = r - k; data[i + 2] = b - k; } // de-fringe the magenta halo
  }
  // keep only the largest connected figure (neighbours' hats or sleeves can reach into this column)
  const W = info.width, H = info.height, lab = new Int32Array(W * H);
  let best = 0, bestN = 0, id = 0;
  for (let p0 = 0; p0 < W * H; p0++) {
    if (!data[p0 * 4 + 3] || lab[p0]) continue;
    id++; let n = 0; const st = [p0]; lab[p0] = id;
    while (st.length) { const p = st.pop(); n++; const x = p % W;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < W * H && data[q * 4 + 3] && !lab[q]) { lab[q] = id; st.push(q); } }
    if (n > bestN) { bestN = n; best = id; }
  }
  for (let p = 0; p < W * H; p++) if (lab[p] !== best) data[p * 4 + 3] = 0;
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 0 }).resize({ height: 900, withoutEnlargement: true }).webp({ quality: 88, alphaQuality: 92 }).toFile(`public/art/${j.name.startsWith("look") ? j.name : "npc-" + j.name}.webp`);
  console.log("ok", j.name);
}
