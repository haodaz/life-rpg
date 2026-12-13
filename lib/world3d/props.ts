// Every model in the world is built in code, voxel by voxel (drago's "art is code" rule).
// 16 voxels per world unit; meshes are scaled by MODEL_SCALE so 1 voxel = 1/16 unit.
import { VoxelBuilder } from "../voxel/VoxelBuilder";

export const VPU = 16; // voxels per unit
export const MODEL_SCALE = 32 / VPU; // VoxelMesher emits 1/32 units per voxel

/** Light, warm parchment-world colours (one light tone everywhere). */
export const C = {
  plaster: 0xf1e6cf, plasterShade: 0xe2d3b6, beam: 0x8a5a3c, beamDark: 0x6b4430,
  wood: 0xb8865a, woodLight: 0xd2a676, woodDark: 0x8f623f, plank: 0xc99a6b, plankAlt: 0xbd8e60, plankGap: 0x8f623f,
  stone: 0xc9c0b3, stoneLight: 0xe0d9cf, stoneDark: 0x9c9385, soot: 0x5a514b,
  fire1: 0xffd36b, fire2: 0xff9a3d, fire3: 0xff6a2a, ember: 0xffb347,
  paper: 0xfaf2df, paperShade: 0xe8dcc2, seal: 0xc0392b, ink: 0x5a4636,
  cloth: 0xb0322a, clothLight: 0xd0574d, clothDark: 0x8a2328, rugGold: 0xd9a43a,
  glass: 0xcfe9f2, glassLight: 0xeaf7fb, gold: 0xd9a43a, goldLight: 0xf2d27a, metal: 0x8d939b,
  green: 0x6d9b4f, greenDark: 0x4b7a37, greenLight: 0x9cc46a, leaf: 0x7fb257, leafDark: 0x5a8c3e, leafLight: 0xa9d17a,
  bottle1: 0x4f9a7a, bottle2: 0x9b4f6e, bottle3: 0xc9a046, grass: 0x9cc46a, grassAlt: 0x8fb95e, grassDark: 0x7aa84f,
  cobble: 0xd8cfc0, cobbleAlt: 0xcabfae, cobbleGap: 0xa89c8a, dirt: 0xc8a77e, roof: 0xb0503a, roofDark: 0x8e3d2c, roofLight: 0xc96a4f,
  water: 0x8fd0e6, waterLight: 0xbfe8f3, portal: 0x9fe8ff, portal2: 0xd6b3ff, lamp: 0xffe2a0,
};

const u = (n: number) => Math.round(n * VPU);
/** Blend two colours (t = 0 → a, 1 → b). */
export function mixC(a: number, b: number, t: number): number {
  const ch = (c: number, sh: number) => (c >> sh) & 255;
  const m = (sh: number) => Math.round(ch(a, sh) + (ch(b, sh) - ch(a, sh)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

/** The tavern shell: plank floor, back wall (−z) and left wall (−x) with wainscot, beams, windows and a door. */
export function tavernShell(W: number, D: number, H: number, backDoor = true) {
  const g = new VoxelBuilder(u(W), u(H), u(D));
  const w = u(W), d = u(D), h = u(H);
  // floor planks run along x, 4 voxels wide, staggered butt joints; each plank its own tone, a few knots
  const tones = [C.plank, C.plankAlt, mixC(C.plank, C.woodLight, 0.35), mixC(C.plankAlt, C.woodDark, 0.18), mixC(C.plank, C.plankAlt, 0.5)];
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    const row = Math.floor(z / 4);
    const seg = Math.floor((x + row * 11) / 37);
    const seam = z % 4 === 0 || (x + row * 11) % 37 === 0;
    const tone = tones[(row * 7 + seg * 3) % tones.length];
    const knot = !seam && ((x * 31 + z * 17 + row) % 211 === 0);
    const grain = !seam && (x + row * 5) % 9 === 0 && z % 4 === 2;
    g.set(x, 0, z, seam ? mixC(C.plankGap, tone, 0.35) : knot ? C.woodDark : grain ? mixC(tone, C.woodDark, 0.12) : tone);
  }
  const wallT = 2;
  // back wall
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) for (let z = 0; z < wallT; z++) {
    let c = y < u(1.1) ? (x % 12 === 0 ? C.woodDark : C.wood) : y < u(1.2) ? C.beamDark : ((x * 13 + y * 7) % 19 === 0 || (x * 5 + y * 11) % 31 === 0) ? C.plasterShade : (x * 3 + y * 17) % 41 === 0 ? mixC(C.plaster, 0xffffff, 0.5) : C.plaster;
    if (x % u(2.5) < 2 && y > u(1.2)) c = C.beam; // timber posts
    if (y > h - 3) c = C.beam;
    g.set(x, y, z, c);
  }
  // left wall
  for (let y = 1; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < wallT; x++) {
    let c = y < u(1.1) ? (z % 12 === 0 ? C.woodDark : C.wood) : y < u(1.2) ? C.beamDark : ((z * 13 + y * 7) % 19 === 0 || (z * 5 + y * 11) % 31 === 0) ? C.plasterShade : (z * 3 + y * 17) % 41 === 0 ? mixC(C.plaster, 0xffffff, 0.5) : C.plaster;
    if (z % u(2.5) < 2 && y > u(1.2)) c = C.beam;
    if (y > h - 3) c = C.beam;
    g.set(x, y, z, c);
  }
  // windows on the left wall: glowing glass with mullions
  for (const zc of [u(D * 0.3), u(D * 0.68)]) {
    for (let y = u(1.6); y < u(3.1); y++) for (let z = zc - u(0.55); z < zc + u(0.55); z++) {
      const frame = y === u(1.6) || y === u(3.1) - 1 || z === zc - u(0.55) || z === zc + u(0.55) - 1;
      const mull = z === zc || y === u(2.35);
      g.set(0, y, z, frame || mull ? C.beamDark : y > u(2.35) ? C.glassLight : C.glass, !(frame || mull));
      g.set(1, y, z, frame || mull ? C.beamDark : C.glass, !(frame || mull));
    }
    g.fillBox(2, u(1.55), zc - u(0.65), 4, u(1.6), zc + u(0.65), C.woodDark); // sill
  }
  if (!backDoor) return g;
  // door on the back wall, right side
  const dx = u(W - 1.6);
  for (let y = 1; y < u(2.4); y++) for (let x = dx - u(0.55); x < dx + u(0.55); x++) {
    const edge = x === dx - u(0.55) || x === dx + u(0.55) - 1 || y === u(2.4) - 1;
    g.set(x, y, 2, edge ? C.beamDark : (x - dx) % 4 === 0 ? C.woodDark : C.wood);
  }
  g.fillBox(dx + u(0.3), u(1.1), 3, dx + u(0.35), u(1.2), 3, C.gold); // handle
  return g;
}

export function fireplace() {
  const g = new VoxelBuilder(u(2.2), u(3.2), u(1));
  const w = u(2.2);
  g.fillBox(0, 0, 0, w - 1, u(1.5), u(0.9), C.stone);
  for (let y = 0; y < u(1.5); y++) for (let x = 0; x < w; x++) if ((x + (Math.floor(y / 3) % 2) * 3) % 6 === 0 || y % 3 === 0) g.set(x, y, u(0.9), C.stoneDark);
  // hearth opening
  g.clearBox(u(0.45), 1, u(0.3), w - u(0.45), u(1.05), u(0.9));
  g.fillBox(u(0.45), 0, u(0.3), w - u(0.45), 0, u(0.9), C.soot);
  // logs + fire (emissive)
  g.fillBox(u(0.6), 1, u(0.45), w - u(0.6), 2, u(0.6), C.woodDark);
  for (let i = 0; i < 90; i++) {
    const x = u(0.62) + Math.floor(Math.random() * (w - u(1.24)));
    const y = 3 + Math.floor(Math.random() * u(0.7));
    const z = u(0.4) + Math.floor(Math.random() * u(0.3));
    const hgt = (y - 3) / u(0.7);
    g.set(x, y, z, hgt > 0.6 ? C.fire1 : hgt > 0.3 ? C.fire2 : C.fire3, true);
  }
  // mantle and chimney
  g.fillBox(0, u(1.5), 0, w - 1, u(1.62), u(1) - 1, C.woodDark);
  g.fillBox(u(0.35), u(1.62), 0, w - u(0.35), u(3.2) - 1, u(0.6), C.stoneLight);
  for (let y = u(1.62); y < u(3.2); y += 3) for (let x = u(0.35); x < w - u(0.35); x++) g.set(x, y, u(0.6), C.stone);
  // candles + a jar on the mantle
  for (const x of [3, w - 4]) { g.fillBox(x, u(1.63), u(0.75), x, u(1.63) + 3, u(0.75), C.paper); g.set(x, u(1.63) + 4, u(0.75), C.fire1, true); }
  g.fillBox(u(1) , u(1.63), u(0.7), u(1) + 3, u(1.63) + 4, u(0.7) + 3, C.bottle1);
  return g;
}

export function counter(len: number) {
  const g = new VoxelBuilder(u(len), u(1.9), u(0.9));
  const w = u(len);
  g.fillBox(0, 0, 0, w - 1, u(0.95), u(0.7), C.wood);
  for (let x = 0; x < w; x += 6) g.fillBox(x, 0, u(0.7), x, u(0.95), u(0.7), C.woodDark);
  g.fillBox(0, u(0.95), 0, w - 1, u(1.05), u(0.9) - 1, C.woodLight);
  // mugs and bottles on top
  for (let x = 3; x < w - 3; x += 9) {
    const kind = (x / 9) % 3;
    if (kind < 1) { g.fillBox(x, u(1.05) + 1, 4, x + 2, u(1.05) + 4, 6, C.metal); g.fillBox(x, u(1.05) + 4, 4, x + 2, u(1.05) + 4, 6, C.paper); }
    else g.fillBox(x, u(1.05) + 1, 4, x + 1, u(1.05) + 7, 5, kind < 2 ? C.bottle2 : C.bottle3);
  }
  return g;
}

export function shelf(len: number) {
  const g = new VoxelBuilder(u(len), u(2.4), u(0.45));
  const w = u(len);
  for (const y of [u(0.9), u(1.5), u(2.1)]) g.fillBox(0, y, 0, w - 1, y + 1, u(0.45) - 1, C.woodDark);
  g.fillBox(0, u(0.9), 0, 1, u(2.2), u(0.45) - 1, C.beamDark);
  g.fillBox(w - 2, u(0.9), 0, w - 1, u(2.2), u(0.45) - 1, C.beamDark);
  const cols = [C.bottle1, C.bottle2, C.bottle3, C.paper, C.cloth];
  for (const y of [u(0.9) + 2, u(1.5) + 2, u(2.1) + 2]) for (let x = 3; x < w - 3; x += 4) {
    const c = cols[(x + y) % cols.length];
    const hgt = c === C.paper ? 5 : 6 + ((x * 7 + y) % 3);
    g.fillBox(x, y, 2, x + 1, y + hgt, 4, c);
  }
  return g;
}

/** The quest board on the wall: a wooden frame pinned with parchment notices and red seals. */
export function questBoard() {
  const g = new VoxelBuilder(u(1.8), u(1.4), 4);
  const w = u(1.8), h = u(1.4);
  g.fillBox(0, 0, 0, w - 1, h - 1, 1, C.woodDark);
  g.fillBox(2, 2, 2, w - 3, h - 3, 2, C.wood);
  const notes = [[4, 5, 8, 9], [14, 4, 7, 10], [23, 6, 6, 8], [5, 14, 9, 6], [17, 15, 8, 5]];
  for (const [x, y, nw, nh] of notes) {
    g.fillBox(x, y, 3, x + nw, y + nh, 3, C.paper);
    for (let yy = y + 2; yy < y + nh - 1; yy += 2) g.fillBox(x + 1, yy, 3, x + nw - 2, yy, 3, C.paperShade);
    g.set(x + Math.floor(nw / 2), y + nh, 3, C.seal);
  }
  return g;
}

export function table() {
  const g = new VoxelBuilder(u(1.2), u(0.8), u(1.2));
  const w = u(1.2);
  g.fillBox(0, u(0.7), 0, w - 1, u(0.78), w - 1, C.woodLight);
  for (const [x, z] of [[2, 2], [w - 4, 2], [2, w - 4], [w - 4, w - 4]]) g.fillBox(x, 0, z, x + 1, u(0.7), z + 1, C.woodDark);
  g.fillBox(u(0.5), u(0.78) + 1, u(0.5), u(0.5) + 2, u(0.78) + 4, u(0.5) + 2, C.metal); // mug
  g.set(u(0.75), u(0.78) + 1, u(0.4), C.paper); g.set(u(0.75), u(0.78) + 2, u(0.4), C.fire1, true); // candle
  return g;
}

export function stool() {
  const g = new VoxelBuilder(6, u(0.5), 6);
  g.fillBox(0, u(0.45), 0, 5, u(0.5) - 1, 5, C.wood);
  g.fillBox(2, 0, 2, 3, u(0.45), 3, C.woodDark);
  return g;
}

export function barrel() {
  const g = new VoxelBuilder(u(0.7), u(0.9), u(0.7));
  const r = u(0.33), c = u(0.35);
  for (let y = 0; y < u(0.9); y++) {
    const bulge = r + (y > 2 && y < u(0.9) - 3 ? 1 : 0);
    g.fillCylinderY(c, y, y, c, bulge, y % 5 === 0 ? C.metal : C.wood);
  }
  return g;
}

export function rug(w: number, d: number) {
  const g = new VoxelBuilder(u(w), 1, u(d));
  for (let z = 0; z < u(d); z++) for (let x = 0; x < u(w); x++) {
    const edge = x < 2 || z < 2 || x >= u(w) - 2 || z >= u(d) - 2;
    const band = x < 4 || z < 4 || x >= u(w) - 4 || z >= u(d) - 4;
    const dia = (Math.abs(x - u(w) / 2) + Math.abs(z - u(d) / 2)) % 8 < 2;
    g.set(x, 0, z, edge ? C.clothDark : band ? C.rugGold : dia ? C.clothLight : C.cloth);
  }
  return g;
}

export function chandelier() {
  const g = new VoxelBuilder(u(1.2), u(0.8), u(1.2));
  const c = u(0.6);
  g.fillBox(c, u(0.3), c, c, u(0.8) - 1, c, C.metal);
  for (let a = 0; a < 16; a++) {
    const x = Math.round(c + Math.cos((a / 16) * Math.PI * 2) * u(0.45));
    const z = Math.round(c + Math.sin((a / 16) * Math.PI * 2) * u(0.45));
    g.set(x, u(0.25), z, C.woodDark);
    if (a % 4 === 0) { g.set(x, u(0.25) + 1, z, C.paper); g.set(x, u(0.25) + 2, z, C.fire1, true); }
  }
  return g;
}

export function plant() {
  const g = new VoxelBuilder(u(0.6), u(1.1), u(0.6));
  const c = u(0.3);
  g.fillCylinderY(c, 0, u(0.35), c, u(0.22), C.roof);
  for (let i = 0; i < 160; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.random() * u(0.28), y = u(0.35) + Math.floor(Math.random() * u(0.7));
    g.set(c + Math.cos(a) * rr, y, c + Math.sin(a) * rr, i % 3 ? C.leaf : C.leafLight);
  }
  return g;
}

// ---------- outdoors: Hearthmoor square ----------

export function groundPatch(W: number, D: number) {
  const g = new VoxelBuilder(u(W), 2, u(D));
  const cx = u(W) / 2, cz = u(D) / 2;
  for (let z = 0; z < u(D); z++) for (let x = 0; x < u(W); x++) {
    const r = Math.hypot((x - cx) / u(W * 0.32), (z - cz) / u(D * 0.32));
    const path = Math.abs(x - cx) < u(0.7) && z < cz;
    if (r < 1 || path) {
      const bx = Math.floor(x / 5), bz = Math.floor(z / 4);
      const gap = x % 5 === 0 || z % 4 === 0;
      g.set(x, 0, z, gap ? C.cobbleGap : (bx + bz) % 3 ? C.cobble : C.cobbleAlt);
    } else {
      const n = (x * 13 + z * 7) % 17;
      g.set(x, 0, z, n < 2 ? C.grassDark : n < 8 ? C.grassAlt : C.grass);
      if (n === 3) g.set(x, 1, z, C.greenLight);
    }
  }
  return g;
}

export function cottage(w: number, d: number, wall = C.plaster, roof = C.roof) {
  const g = new VoxelBuilder(u(w) + 4, u(2.6), u(d) + 4);
  const W = u(w), D = u(d);
  g.fillBox(2, 0, 2, W + 1, u(1.4), D + 1, wall);
  for (let x = 2; x <= W + 1; x += u(1)) g.fillBox(x, 0, D + 1, x + 1, u(1.4), D + 1, C.beam);
  g.fillBox(2, u(1.4) - 1, D + 1, W + 1, u(1.4), D + 1, C.beam);
  // door + window on the front (+z)
  g.fillBox(Math.floor(W / 2) - 3, 0, D + 1, Math.floor(W / 2) + 3, u(0.9), D + 1, C.woodDark);
  g.fillBox(4, u(0.55), D + 1, 9, u(0.95), D + 1, C.glass, true);
  // stepped pitched roof along x
  const peak = u(1.1);
  for (let s = 0; s <= peak; s++) {
    const z0 = s, z1 = D + 3 - s;
    if (z0 > z1) break;
    g.fillBox(0, u(1.4) + s, z0, W + 3, u(1.4) + s, z1, s % 2 ? roof : C.roofDark);
  }
  g.fillBox(W - 4, u(1.4), Math.floor(D / 2), W - 1, u(2.5), Math.floor(D / 2) + 3, C.stoneDark); // chimney
  return g;
}

export function well() {
  const g = new VoxelBuilder(u(1.2), u(1.6), u(1.2));
  const c = u(0.6);
  for (let y = 0; y < u(0.55); y++) g.fillCylinderY(c, y, y, c, u(0.55), y % 3 === 0 ? C.stoneDark : C.stone);
  g.fillCylinderY(c, 1, u(0.5), c, u(0.4), C.water, true);
  g.fillCylinderY(c, u(0.5), u(0.5), c, u(0.2), C.waterLight, true);
  for (const x of [1, u(1.2) - 2]) g.fillBox(x, u(0.55), c - 1, x + 1, u(1.4), c, C.woodDark);
  for (let s = 0; s < 4; s++) g.fillBox(0, u(1.35) + s, c - 4 + s, u(1.2) - 1, u(1.35) + s, c + 4 - s, s % 2 ? C.roof : C.roofDark);
  return g;
}

/** The Realm Gate: a stone arch with a shimmering portal. */
export function portalGate() {
  const g = new VoxelBuilder(u(2.2), u(3), 6);
  const w = u(2.2), cx = w / 2;
  for (let y = 0; y < u(3); y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / (w / 2), dy = y / u(3);
    const outer = dx * dx + Math.pow(Math.max(0, dy - 0.45) / 0.55, 2) <= 1;
    const inner = Math.pow((x - cx) / (w / 2 - 5), 2) + Math.pow(Math.max(0, dy - 0.45) / 0.5, 2) <= 1 && y < u(2.8);
    if (!outer) continue;
    if (inner) { const t = (x + y) % 7; g.set(x, y, 3, t < 3 ? C.portal : t < 5 ? C.portal2 : 0xffffff, true); }
    else for (let z = 0; z < 6; z++) g.set(x, y, z, (x + y) % 6 === 0 ? C.stoneDark : (y % 5 === 0 ? C.stone : C.stoneLight));
  }
  return g;
}

export function noticeBoard() {
  const g = new VoxelBuilder(u(1.6), u(1.9), 6);
  const w = u(1.6);
  for (const x of [2, w - 4]) g.fillBox(x, 0, 2, x + 1, u(1.9) - 1, 3, C.woodDark);
  g.fillBox(0, u(0.7), 0, w - 1, u(1.7), 1, C.wood);
  for (let s = 0; s < 3; s++) g.fillBox(-1 + s, u(1.7) + s, 0, w - s, u(1.7) + s, 3, C.roof);
  const notes = [[3, 14, 7, 8], [12, 13, 8, 10], [5, 24, 9, 4], [16, 25, 6, 3]];
  for (const [x, y, nw, nh] of notes) { g.fillBox(x, y, 2, x + nw, y + nh, 2, C.paper); g.set(x + 3, y + nh, 2, C.seal); }
  g.fillBox(u(0.6), u(1.55), 2, u(1), u(1.62), 2, C.gold);
  return g;
}

export function tree() {
  const g = new VoxelBuilder(u(1.6), u(3), u(1.6));
  const c = u(0.8);
  g.fillBox(c - 2, 0, c - 2, c + 1, u(1.2), c + 1, C.beam);
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI, r = Math.cbrt(Math.random()) * u(0.75);
    const x = c + Math.cos(a) * Math.sin(b) * r, z = c + Math.sin(a) * Math.sin(b) * r, y = u(1.9) + Math.cos(b) * r * 0.85;
    g.set(x, y, z, y > u(2.2) ? C.leafLight : i % 4 ? C.leaf : C.leafDark);
  }
  return g;
}

export function lampPost() {
  const g = new VoxelBuilder(6, u(1.9), 6);
  g.fillBox(2, 0, 2, 3, u(1.6), 3, C.beamDark);
  g.fillBox(1, u(1.6), 1, 4, u(1.85), 4, C.lamp, true);
  g.fillBox(0, u(1.85), 0, 5, u(1.9) - 1, 5, C.beamDark);
  return g;
}

export function fence(len: number) {
  const g = new VoxelBuilder(u(len), u(0.6), 2);
  for (let x = 0; x < u(len); x += 6) g.fillBox(x, 0, 0, x + 1, u(0.6) - 1, 1, C.wood);
  g.fillBox(0, u(0.4), 0, u(len) - 1, u(0.45), 1, C.woodLight);
  return g;
}

/** The tavern front, seen from the square: plaster and timber, a sign, a lit doorway. */
export function tavernFront() {
  const g = new VoxelBuilder(u(4.6), u(3.4), u(1.2));
  const w = u(4.6);
  g.fillBox(0, 0, 0, w - 1, u(2.2), u(1) - 1, C.plaster);
  for (let x = 0; x < w; x += u(1.15)) g.fillBox(x, 0, u(1) - 1, x + 1, u(2.2), u(1) - 1, C.beam);
  g.fillBox(0, u(1.15), u(1) - 1, w - 1, u(1.2), u(1) - 1, C.beam);
  g.fillBox(Math.floor(w / 2) - u(0.45), 0, u(1) - 1, Math.floor(w / 2) + u(0.45), u(1.05), u(1) - 1, C.lamp, true);
  g.fillBox(Math.floor(w / 2) - u(0.5), u(1.05), u(1) - 1, Math.floor(w / 2) + u(0.5), u(1.1), u(1) - 1, C.beamDark);
  for (const x of [u(0.5), w - u(1.2)]) g.fillBox(x, u(0.45), u(1) - 1, x + u(0.65), u(0.95), u(1) - 1, C.glass, true);
  for (let s = 0; s <= u(0.9); s++) g.fillBox(0, u(2.2) + s, s, w - 1, u(2.2) + s, u(1.2) - 1, s % 2 ? C.roof : C.roofDark);
  // hanging sign
  g.fillBox(w - u(1.1), u(1.5), u(1), w - u(1.1), u(1.55), u(1.2) - 1, C.beamDark);
  g.fillBox(w - u(1.4), u(1.15), u(1.2) - 1, w - u(0.8), u(1.48), u(1.2) - 1, C.gold);
  return g;
}

// ---------- details ----------

/** A long cloth banner with a gold sleeping-dragon mark, hung on a wall (front at +z). */
export function banner(color = C.cloth, dark = C.clothDark) {
  const g = new VoxelBuilder(u(0.7), u(1.5), 2);
  const w = u(0.7), h = u(1.5);
  g.fillBox(0, h - 2, 0, w - 1, h - 1, 1, C.beamDark);
  for (let y = 0; y < h - 2; y++) for (let x = 1; x < w - 1; x++) {
    const tail = y < 4 && Math.abs(x - w / 2) < (4 - y) * 1.6;
    if (tail) continue;
    const edge = x === 1 || x === w - 2;
    g.set(x, y, 1, edge ? C.gold : dark === C.clothDark && y % 9 === 0 ? dark : color);
  }
  // dragon mark: a gold ring with a curl
  const cx = Math.floor(w / 2), cy = Math.floor(h * 0.58);
  for (let a = 0; a < 24; a++) g.set(cx + Math.round(Math.cos((a / 24) * 6.28) * 3), cy + Math.round(Math.sin((a / 24) * 6.28) * 3), 1, C.goldLight);
  g.fillBox(cx - 1, cy - 1, 1, cx + 1, cy + 1, 1, C.goldLight);
  return g;
}

export function shieldDecor() {
  const g = new VoxelBuilder(u(1.1), u(1.1), 3);
  const c = u(0.55);
  for (let y = 0; y < u(1.1); y++) for (let x = 0; x < u(1.1); x++) {
    const dx = x - c, dy = y - c;
    // crossed swords
    if (Math.abs(dx - dy) < 1 || Math.abs(dx + dy) < 1) g.set(x, y, 0, Math.abs(dy) > c - 4 ? C.beamDark : C.metal);
    // round shield
    if (dx * dx + dy * dy < (c * 0.62) ** 2) g.set(x, y, 2, dx * dx + dy * dy < (c * 0.2) ** 2 ? C.gold : (dx * dx + dy * dy > (c * 0.52) ** 2 ? C.metal : y > c ? C.cloth : C.paper));
  }
  return g;
}

export function sconce() {
  const g = new VoxelBuilder(6, 10, 5);
  g.fillBox(2, 0, 0, 3, 3, 3, C.metal);
  g.fillBox(1, 3, 1, 4, 4, 4, C.metal);
  g.fillBox(2, 5, 2, 3, 7, 3, C.paper);
  g.fillBox(2, 8, 2, 3, 9, 3, C.fire1, true);
  return g;
}

export function herbs() {
  const g = new VoxelBuilder(u(1.4), u(0.7), 3);
  g.fillBox(0, u(0.65), 0, u(1.4) - 1, u(0.7) - 1, 1, C.beamDark);
  for (let i = 0; i < 5; i++) {
    const x = 3 + i * Math.floor((u(1.4) - 6) / 4);
    const col = [C.leaf, C.leafDark, C.bottle3, C.leafLight, C.roofLight][i];
    g.fillBox(x, u(0.6), 1, x, u(0.65), 1, C.ink);
    for (let y = u(0.25); y < u(0.6); y++) { const wdt = Math.max(0, Math.floor((y - u(0.25)) / 3)); g.fillBox(x - wdt, y, 1, x + wdt, y, 2, col); }
  }
  return g;
}

export function crates() {
  const g = new VoxelBuilder(u(1.2), u(1.3), u(0.8));
  const box = (x0: number, y0: number, z0: number, s: number) => {
    g.fillBox(x0, y0, z0, x0 + s - 1, y0 + s - 1, z0 + s - 1, C.woodLight);
    for (const e of [0, s - 1]) {
      g.fillBox(x0 + e, y0, z0, x0 + e, y0 + s - 1, z0 + s - 1, C.woodDark);
      g.fillBox(x0, y0 + e, z0, x0 + s - 1, y0 + e, z0 + s - 1, C.woodDark);
    }
    for (let k = 0; k < s; k++) g.set(x0 + k, y0 + k, z0 + s - 1, C.woodDark);
  };
  box(0, 0, 0, u(0.62)); box(u(0.6), 0, 1, u(0.55)); box(u(0.25), u(0.62), 1, u(0.55));
  return g;
}

export function bench(len: number) {
  const g = new VoxelBuilder(u(len), u(0.5), u(0.45));
  g.fillBox(0, u(0.42), 0, u(len) - 1, u(0.5) - 1, u(0.45) - 1, C.wood);
  for (const x of [2, u(len) - 4]) g.fillBox(x, 0, 2, x + 1, u(0.42), u(0.45) - 3, C.woodDark);
  return g;
}

/** Stone apron in front of the hearth. */
export function hearthApron(w: number, d: number) {
  const g = new VoxelBuilder(u(w), 1, u(d));
  for (let z = 0; z < u(d); z++) for (let x = 0; x < u(w); x++) g.set(x, 0, z, x % 6 === 0 || z % 6 === 0 ? C.stoneDark : (x + z) % 4 ? C.stone : C.stoneLight);
  return g;
}

export function candle() {
  const g = new VoxelBuilder(3, 7, 3);
  g.fillBox(0, 0, 0, 2, 0, 2, C.gold);
  g.fillBox(1, 1, 1, 1, 4, 1, C.paper);
  g.set(1, 5, 1, C.fire1, true); g.set(1, 6, 1, C.fire2, true);
  return g;
}

export function flowerBed(w: number, d: number) {
  const g = new VoxelBuilder(u(w), u(0.45), u(d));
  g.fillBox(0, 0, 0, u(w) - 1, 2, u(d) - 1, C.beam);
  g.fillBox(1, 1, 1, u(w) - 2, 3, u(d) - 2, C.dirt);
  const pet = [0xf2a7b5, 0xf7d36b, 0xffffff, 0xc9a2e8, 0xff9b7a];
  for (let i = 0; i < u(w) * u(d) / 5; i++) {
    const x = 2 + Math.floor(Math.random() * (u(w) - 4)), z = 2 + Math.floor(Math.random() * (u(d) - 4));
    const hgt = 4 + Math.floor(Math.random() * 3);
    g.fillBox(x, 3, z, x, hgt, z, C.leafDark);
    g.set(x, hgt + 1, z, pet[i % pet.length]);
  }
  return g;
}

export function bush() {
  const g = new VoxelBuilder(u(1), u(0.8), u(1));
  const c = u(0.5);
  for (let i = 0; i < 380; i++) {
    const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * u(0.45), y = Math.floor(Math.random() * u(0.7) * (1 - r / u(0.5)));
    g.set(c + Math.cos(a) * r, y, c + Math.sin(a) * r, y > u(0.4) ? C.leafLight : i % 5 ? C.leaf : C.leafDark);
  }
  return g;
}

export function cart() {
  const g = new VoxelBuilder(u(1.8), u(1.2), u(1.1));
  g.fillBox(2, u(0.35), 2, u(1.8) - 3, u(0.75), u(1.1) - 3, C.wood);
  g.clearBox(4, u(0.42), 4, u(1.8) - 5, u(0.75), u(1.1) - 5);
  // produce
  const prod = [C.roof, C.bottle3, C.leaf, 0xf2a7b5];
  for (let i = 0; i < 70; i++) g.set(5 + Math.floor(Math.random() * (u(1.8) - 10)), u(0.45) + Math.floor(Math.random() * 6), 5 + Math.floor(Math.random() * (u(1.1) - 10)), prod[i % 4]);
  for (const x of [u(0.45), u(1.35)]) for (const z of [0, u(1.1) - 1]) for (let a = 0; a < 20; a++) g.set(x + Math.round(Math.cos(a / 3.2) * 5), u(0.32) + Math.round(Math.sin(a / 3.2) * 5), z, C.beamDark);
  g.fillBox(u(1.8) - 2, u(0.5), u(0.5) - 1, u(1.8) - 1, u(0.55), u(0.5), C.beamDark);
  return g;
}

/** A string of little triangular flags between two posts. */
export function bunting(len: number) {
  const g = new VoxelBuilder(u(len), u(2.8), 2);
  const L = u(len);
  for (const x of [0, L - 2]) g.fillBox(x, 0, 0, x + 1, u(2.8) - 1, 1, C.beamDark);
  const cols = [C.cloth, C.gold, C.green, C.paper, 0x8e6fb0];
  for (let x = 2; x < L - 2; x++) {
    const sag = Math.round(Math.sin((x / L) * Math.PI) * 8);
    const y = u(2.7) - sag;
    g.set(x, y, 1, C.ink);
    if (x % 8 < 5) { const k = Math.floor(x / 8) % cols.length; for (let d = 1; d < 5 - Math.abs((x % 8) - 2); d++) g.set(x, y - d, 1, cols[k]); }
  }
  return g;
}

/** A framed painting of Hearthmoor's hills for the tavern wall (front at +z). */
export function painting() {
  const g = new VoxelBuilder(u(1.3), u(0.9), 2);
  const w = u(1.3), h = u(0.9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const frame = x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
    if (frame) { g.set(x, y, 0, (x + y) % 3 ? C.gold : C.goldLight); g.set(x, y, 1, C.gold); continue; }
    const hill1 = y < 5 + Math.round(Math.sin(x / 3) * 2 + 3);
    const hill2 = y < 8 + Math.round(Math.sin(x / 5 + 1) * 2);
    const sun = Math.hypot(x - w * 0.72, y - h * 0.68) < 2.6;
    g.set(x, y, 0, hill1 ? C.leafDark : hill2 ? C.leaf : sun ? C.goldLight : y > h * 0.6 ? 0xcfe7f2 : 0xe8f3f6);
  }
  g.fillBox(Math.floor(w * 0.3), 6, 0, Math.floor(w * 0.3) + 2, 8, 0, C.roof); // a little house
  return g;
}

/** Wainscot rail with panels, laid along a wall (front at +z). */
export function flameCore() {
  const g = new VoxelBuilder(u(0.9), u(0.6), u(0.3));
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(Math.random() * u(0.9)), z = Math.floor(Math.random() * u(0.3));
    const hgt = Math.floor(Math.random() * u(0.6) * (1 - Math.abs(x - u(0.45)) / u(0.5)));
    for (let y = 0; y < hgt; y++) g.set(x, y, z, y > hgt * 0.7 ? C.fire1 : y > hgt * 0.35 ? C.fire2 : C.fire3, true);
  }
  return g;
}

// ---------- the entryway (inside, by the door) ----------

export function doormat() {
  const g = new VoxelBuilder(u(1.2), 1, u(0.8));
  for (let z = 0; z < u(0.8); z++) for (let x = 0; x < u(1.2); x++) {
    const edge = x < 2 || z < 2 || x >= u(1.2) - 2 || z >= u(0.8) - 2;
    g.set(x, 0, z, edge ? C.beamDark : (x + z) % 4 < 2 ? C.dirt : mixC(C.dirt, C.beam, 0.4));
  }
  return g;
}

/** A coat stand with a cloak and a hat, by the door. */
export function coatRack() {
  const g = new VoxelBuilder(u(0.7), u(2.1), u(0.7));
  const c = u(0.35);
  g.fillCylinderY(c, 0, 1, c, u(0.25), C.beamDark);
  g.fillBox(c - 1, 0, c - 1, c, u(1.95), c, C.beam);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillBox(c + dx * 4, u(1.8), c + dz * 4, c + dx * 5, u(1.85), c + dz * 5, C.beamDark);
  // a red cloak hanging on the front hook
  for (let y = u(0.7); y < u(1.8); y++) { const wd = Math.round(2 + (u(1.8) - y) / 5); g.fillBox(c - wd, y, c + 2, c + wd, y, c + 4, y % 7 === 0 ? C.clothDark : C.cloth); }
  // a hat on top
  g.fillCylinderY(c, u(1.95), u(1.97), c, 6, C.wood); g.fillCylinderY(c, u(1.97), u(2.08), c, 4, C.woodDark);
  return g;
}

/** Boots and walking sticks by the door. */
export function bootRack() {
  const g = new VoxelBuilder(u(0.9), u(1.1), u(0.4));
  g.fillBox(0, 0, 0, u(0.9) - 1, 1, u(0.4) - 1, C.woodDark);
  for (const x of [2, 9]) { g.fillBox(x, 2, 2, x + 4, 5, 4, C.beam); g.fillBox(x + 3, 2, 1, x + 5, 3, 5, C.beam); }
  g.fillCylinderY(u(0.72), 2, u(0.45), u(0.2), 3, C.metal);
  for (const [x, col] of [[u(0.68), C.wood], [u(0.75), C.beamDark]] as [number, number][]) g.fillBox(x, 2, u(0.2), x, u(1.05), u(0.2), col);
  return g;
}

// ---------- the tavern seen from the square ----------

/** The Sleeping Dragon from outside: stone base, timber-framed upper floor with flower boxes, gabled roof
 *  with a dormer, a porch with steps, lanterns and a hanging dragon sign. Front faces +z. */
export function tavernExterior() {
  const W = u(6), D = u(2.6), H = u(4.6);
  const g = new VoxelBuilder(W, H, D + u(0.9));
  const front = D - 1;
  // ground floor: stone base to 0.5, plaster with timber to 1.9
  for (let y = 0; y < u(1.9); y++) for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    const shell = x === 0 || x === W - 1 || z === front || z === 0;
    if (!shell) continue;
    let c = y < u(0.5) ? (((x >> 2) + (y >> 2)) % 2 ? C.stone : C.stoneLight) : (x % u(1.2) < 2 || y > u(1.82) ? C.beam : ((x * 7 + y * 3) % 23 === 0 ? C.plasterShade : C.plaster));
    if (y >= u(0.5) && y < u(0.56)) c = C.stoneDark;
    g.set(x, y, z, c);
  }
  // upper floor overhangs the front by 0.25
  const jut = u(0.25);
  for (let y = u(1.9); y < u(3.3); y++) for (let x = 0; x < W; x++) for (let z = 0; z <= front + jut; z++) {
    const shell = x === 0 || x === W - 1 || z === front + jut || z === 0;
    if (!shell) continue;
    const post = x % u(1.0) < 2 || y < u(1.96) || y > u(3.24);
    const brace = z === front + jut && (Math.abs((x % u(1.0)) - (y - u(1.9)) * 0.7) < 1.2);
    g.set(x, y, z, post || brace ? C.beam : C.plaster);
  }
  // upstairs windows with flower boxes (front)
  for (const wx of [u(0.9), u(2.6), u(4.3)]) {
    g.fillBox(wx, u(2.25), front + jut, wx + u(0.75), u(2.95), front + jut, C.glass, true);
    g.fillBox(wx + u(0.37), u(2.25), front + jut, wx + u(0.38), u(2.95), front + jut, C.beamDark);
    g.fillBox(wx - 1, u(2.1), front + jut + 1, wx + u(0.75) + 1, u(2.22), front + jut + 3, C.woodDark);
    for (let x = wx; x <= wx + u(0.75); x += 2) g.set(x, u(2.24) + (x % 3), front + jut + 2, [0xf2a7b5, 0xf7d36b, 0xffffff, C.leaf][x % 4]);
  }
  // downstairs: big windows either side of the door
  for (const wx of [u(0.5), u(4.2)]) {
    g.fillBox(wx, u(0.7), front, wx + u(1.3), u(1.55), front, C.glass, true);
    for (let k = 1; k < 4; k++) g.fillBox(wx + Math.round((k * u(1.3)) / 4), u(0.7), front, wx + Math.round((k * u(1.3)) / 4), u(1.55), front, C.beamDark);
    g.fillBox(wx - 1, u(0.65), front + 1, wx + u(1.3) + 1, u(0.7), front + 2, C.woodDark);
  }
  // the door: warm light, frame, porch steps and an awning on brackets
  const dx = Math.floor(W / 2);
  g.fillBox(dx - u(0.55), 0, front, dx + u(0.55), u(1.5), front, C.lamp, true);
  g.fillBox(dx - u(0.62), 0, front + 1, dx - u(0.55), u(1.58), front + 1, C.beamDark);
  g.fillBox(dx + u(0.55), 0, front + 1, dx + u(0.62), u(1.58), front + 1, C.beamDark);
  g.fillBox(dx - u(0.62), u(1.5), front + 1, dx + u(0.62), u(1.58), front + 1, C.beamDark);
  for (let s = 0; s < 3; s++) g.fillBox(dx - u(0.8) + s * 2, 0, front + 1, dx + u(0.8) - s * 2, 2 - s, front + u(0.75) - s * 3, s % 2 ? C.stone : C.stoneLight);
  for (let k = 0; k < 6; k++) g.fillBox(dx - u(1.0), u(1.75) - k, front + 1 + k * 2, dx + u(1.0), u(1.75) - k, front + 2 + k * 2, k % 2 ? C.roof : C.roofLight);
  for (const lx of [dx - u(0.85), dx + u(0.85)]) { g.fillBox(lx, u(1.1), front + 1, lx + 2, u(1.12), front + 3, C.beamDark); g.fillBox(lx, u(0.85), front + 3, lx + 2, u(1.08), front + 5, C.lamp, true); }
  // hanging sign: bracket and a gold disc with a sleeping green dragon
  g.fillBox(W - u(0.7), u(1.85), front + jut, W - u(0.7) + 1, u(1.9), front + u(0.85), C.beamDark);
  const sx = W - u(0.7), sy = u(1.55), sz = front + u(0.75);
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
    const r2 = x * x + y * y;
    if (r2 > 36) continue;
    const ring = r2 > 25;
    const dragon = !ring && ((y < 1 && y > -3 && x > -4 && x < 4) || (x > 2 && x < 5 && y < 3 && y > -2));
    g.set(sx + x, sy + y, sz, ring ? C.beamDark : dragon ? C.green : C.goldLight);
  }
  // gabled roof along x with a dormer, eaves overhanging
  const roofBase = u(3.3), ridge = Math.floor((D + jut) / 2) + 2;
  for (let s = 0; s <= ridge; s++) {
    const z0 = -2 + s, z1 = front + jut + 2 - s;
    if (z0 > z1) break;
    for (let x = -1; x <= W; x++) for (const z of [z0, z1]) g.set(x, roofBase + s, z, (x + s) % 5 === 0 ? C.roofDark : s % 2 ? C.roof : C.roofLight);
    if (s === ridge) g.fillBox(0, roofBase + s, z0, W - 1, roofBase + s, z1, C.roofDark);
  }
  // fill gable ends
  for (let s = 0; s <= ridge; s++) for (const x of [0, W - 1]) g.fillBox(x, roofBase + s - 1, -1 + s, x, roofBase + s - 1, front + jut + 1 - s, C.plaster);
  // dormer window
  const mx = Math.floor(W * 0.35);
  g.fillBox(mx, roofBase + 2, front + jut - 4, mx + u(0.8), roofBase + u(0.75), front + jut - 3, C.plaster);
  g.fillBox(mx + 3, roofBase + 5, front + jut - 3, mx + u(0.8) - 3, roofBase + u(0.6), front + jut - 3, C.glass, true);
  for (let s = 0; s < 5; s++) g.fillBox(mx - 1 + s, roofBase + u(0.75) + s, front + jut - 6, mx + u(0.8) + 1 - s, roofBase + u(0.75) + s, front + jut - 2, C.roofDark);
  // chimney
  g.fillBox(W - u(1.2), roofBase, u(0.8), W - u(0.75), H - 1, u(1.25), C.stone);
  g.fillBox(W - u(1.25), H - 3, u(0.75), W - u(0.7), H - 1, u(1.3), C.stoneDark);
  // ivy up the left corner
  for (let y = 0; y < u(2.6); y++) for (let k = 0; k < 4; k++) if ((y * 7 + k * 13) % 5 < 3) g.set(1 + k + Math.round(Math.sin(y / 5) * 2), y, front + 1, y % 4 ? C.leaf : C.leafDark);
  return g;
}

// ---------- the stairs up, and the hero's own room ----------

/** A wooden staircase climbing toward the back (−z), railing on the open (+x) side. */
export function staircase(width: number, length: number, rise: number) {
  const W = u(width), L = u(length), R = u(rise);
  const g = new VoxelBuilder(W + 2, R + u(0.9), L);
  const steps = 12;
  for (let k = 0; k < steps; k++) {
    const z1 = L - 1 - Math.round((k * L) / steps), z0 = L - Math.round(((k + 1) * L) / steps);
    const h = Math.round(((k + 1) * R) / steps);
    g.fillBox(0, 0, z0, W - 1, h - 2, z1, C.woodDark);
    g.fillBox(0, h - 1, z0, W - 1, h - 1, z1, k % 2 ? C.plank : C.plankAlt);
    g.fillBox(0, h - 1, z1, W - 1, h - 1, z1, C.woodLight); // nosing
  }
  // railing: posts and a sloped handrail
  for (let z = 0; z < L; z += 6) {
    const h = Math.round(R * (1 - z / L));
    g.fillBox(W, Math.max(0, h - 1), z, W + 1, h + u(0.8), z + 1, C.beam);
  }
  for (let z = 0; z < L; z++) { const h = Math.round(R * (1 - z / L)) + u(0.8); g.fillBox(W, h, z, W + 1, h + 1, z, C.beamDark); }
  return g;
}

export function bed() {
  const g = new VoxelBuilder(u(1.3), u(1.0), u(2.1));
  const w = u(1.3), d = u(2.1);
  g.fillBox(0, 0, 0, w - 1, u(0.35), d - 1, C.woodDark);
  g.fillBox(0, 0, 0, w - 1, u(0.95), 2, C.wood); // headboard
  g.fillBox(2, u(0.36), 3, w - 3, u(0.48), d - 2, C.paper); // mattress
  g.fillBox(3, u(0.49), 4, w - 4, u(0.58), 9, 0xffffff); // pillow
  g.fillBox(1, u(0.49), 11, w - 2, u(0.55), d - 2, C.cloth); // blanket
  for (let z = 11; z < d - 2; z += 4) g.fillBox(1, u(0.55), z, w - 2, u(0.55), z, C.clothLight);
  g.fillBox(1, u(0.2), d - 1, w - 2, u(0.55), d - 1, C.clothDark); // blanket fold over the foot
  return g;
}

export function desk() {
  const g = new VoxelBuilder(u(1.4), u(1.1), u(0.7));
  const w = u(1.4), d = u(0.7);
  g.fillBox(0, u(0.72), 0, w - 1, u(0.78), d - 1, C.woodLight);
  for (const x of [1, w - 3]) g.fillBox(x, 0, 1, x + 1, u(0.72), d - 2, C.woodDark);
  g.fillBox(w - u(0.5), u(0.4), 1, w - 3, u(0.72), d - 2, C.wood); // drawers
  g.fillBox(4, u(0.79), 3, 12, u(0.79) + 1, 9, C.paper); // open book
  g.fillBox(8, u(0.79), 3, 8, u(0.79) + 1, 9, C.ink);
  g.fillBox(15, u(0.79), 4, 15, u(0.79) + 5, 4, 0xffffff); // quill
  g.fillBox(w - 6, u(0.79), 3, w - 5, u(0.79) + 3, 4, C.paper); g.set(w - 6, u(0.79) + 4, 3, C.fire1, true); // candle
  return g;
}

export function wardrobe() {
  const g = new VoxelBuilder(u(1.1), u(2.2), u(0.6));
  const w = u(1.1), h = u(2.2), d = u(0.6);
  g.fillBox(0, 0, 0, w - 1, h - 1, d - 1, C.wood);
  g.fillBox(0, h - 2, 0, w - 1, h - 1, d, C.woodDark);
  g.fillBox(Math.floor(w / 2), 2, d - 1, Math.floor(w / 2), h - 4, d - 1, C.woodDark);
  for (const x of [Math.floor(w / 2) - 2, Math.floor(w / 2) + 2]) g.fillBox(x, u(1.1), d, x, u(1.2), d, C.gold);
  return g;
}

export function chest() {
  const g = new VoxelBuilder(u(0.9), u(0.6), u(0.55));
  const w = u(0.9), d = u(0.55);
  g.fillBox(0, 0, 0, w - 1, u(0.4), d - 1, C.wood);
  for (let k = 0; k < 4; k++) g.fillBox(0, u(0.4) + k, k > 2 ? 1 : 0, w - 1, u(0.4) + k, d - 1 - (k > 2 ? 1 : 0), C.woodLight);
  for (const x of [2, w - 3]) g.fillBox(x, 0, d - 1, x, u(0.45), d - 1, C.gold);
  g.fillBox(Math.floor(w / 2) - 1, u(0.3), d - 1, Math.floor(w / 2) + 1, u(0.38), d - 1, C.goldLight);
  return g;
}

/** A gear stand: a wooden mannequin cross where the hero's worn gear is shown. */
export function gearStand() {
  const g = new VoxelBuilder(u(0.8), u(1.8), u(0.5));
  const c = u(0.4);
  g.fillBox(c - 4, 0, 2, c + 4, 1, 6, C.beamDark);
  g.fillBox(c - 1, 2, 3, c, u(1.55), 4, C.beam);
  g.fillBox(c - 8, u(1.3), 3, c + 8, u(1.35), 4, C.beam);
  return g;
}

/** The thick base a space stands on, so it reads as a diorama floating over the sky (top at its height). */
export function plinth(w: number, d: number, h: number, kind: "wood" | "earth") {
  const W = u(w), D = u(d), H = u(h);
  const g = new VoxelBuilder(W, H, D);
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const edge = x === 0 || z === 0 || x === W - 1 || z === D - 1;
    if (!edge && y < H - 1) continue; // hollow: only the skin shows
    let c: number;
    if (kind === "wood") {
      c = y >= H - 2 ? C.beamDark : y < 2 ? C.stoneDark : (y % 6 === 0 ? C.beam : ((x + z) % 9 === 0 ? C.beamDark : C.wood));
      if (y < H * 0.45) c = ((x + z) >> 2) % 2 ? C.stone : C.stoneLight; // stone footing under the timber
    } else {
      const band = y / H;
      c = band > 0.85 ? (((x * 7 + z * 3) % 5) ? C.grass : C.grassDark) : band > 0.6 ? C.dirt : ((((x + z) >> 2) + (y >> 2)) % 3 ? C.stone : C.stoneDark);
    }
    g.set(x, y, z, c);
  }
  return g;
}

/**
 * The entryway: a small porch that juts out of the tavern's front edge, with the way out at its far end.
 * Plank floor like the tavern, one plaster-and-timber wall on the side away from the camera (so the inside stays
 * visible), a door frame at the outer end and the door itself swung open against the wall.
 */
export function entryway(w: number, d: number, H: number) {
  const W = u(w), D = u(d), h = u(H);
  const g = new VoxelBuilder(W, h, D);
  const tones = [C.plank, C.plankAlt, mixC(C.plank, C.woodLight, 0.35), mixC(C.plankAlt, C.woodDark, 0.18)];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const seam = x % 4 === 0;
    g.set(x, 0, z, seam ? mixC(C.plankGap, C.plank, 0.35) : tones[((x >> 2) * 3 + (z >> 4)) % tones.length]);
  }
  // the wall on the -x side: wainscot, beam, plaster with timber posts
  for (let y = 1; y < h; y++) for (let z = 0; z < D; z++) for (let x = 0; x < 2; x++) {
    let c = y < u(1.1) ? (z % 12 === 0 ? C.woodDark : C.wood) : y < u(1.2) ? C.beamDark : ((z * 13 + y * 7) % 19 === 0) ? C.plasterShade : C.plaster;
    if ((z < 2 || z > D - 3) && y > u(1.2)) c = C.beam;
    if (y > h - 3) c = C.beam;
    g.set(x, y, z, c);
  }
  // the door frame at the far end: two posts and a lintel, threshold stone
  const fz = D - 3;
  for (let y = 1; y < u(2.6); y++) for (let z = fz; z < D; z++) { for (let x = 2; x < 5; x++) g.set(x, y, z, C.beamDark); for (let x = W - 3; x < W; x++) g.set(x, y, z, C.beamDark); }
  for (let y = u(2.45); y < u(2.7); y++) for (let z = fz; z < D; z++) for (let x = 2; x < W; x++) g.set(x, y, z, C.beam);
  for (let z = fz; z < D; z++) for (let x = 5; x < W - 3; x++) g.set(x, 1, z, C.stoneLight);
  // the door, swung open against the wall: planks with two iron straps and a ring
  const dz0 = D - 3 - u(1.05);
  for (let y = 1; y < u(2.35); y++) for (let z = dz0; z < D - 4; z++) for (let x = 2; x < 4; x++) {
    const strap = y === u(0.6) || y === u(1.8);
    g.set(x, y, z, strap ? C.stoneDark : (z - dz0) % 5 === 0 ? C.woodDark : C.wood);
  }
  g.fillBox(4, u(1.15), dz0 + u(0.6), 5, u(1.25), dz0 + u(0.7), C.gold);
  return g;
}

/**
 * The kitchen beside the tavern: a stone-flag floor and a back wall of tiles over a timber wainscot, with a row
 * of hooks and copper pans. Only the back wall: the tavern side and the front stay open to the camera.
 */
export function kitchenShell(w: number, d: number, H: number) {
  const W = u(w), D = u(d), h = u(H);
  const g = new VoxelBuilder(W, h, D);
  // big stone flags, 8x8 voxels, each slightly different, with mortar lines
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const seam = x % 8 === 0 || z % 8 === 0;
    const k = ((x >> 3) * 7 + (z >> 3) * 13) % 5;
    const flag = [C.stone, C.stoneLight, mixC(C.stone, C.stoneLight, 0.5), mixC(C.stone, C.cobbleAlt, 0.5), C.cobble][k];
    g.set(x, 0, z, seam ? C.cobbleGap : flag);
  }
  // back wall (z = 0 side): timber wainscot, then glazed cream tiles with a blue-green band, beam on top
  for (let y = 1; y < h; y++) for (let x = 0; x < W; x++) for (let z = 0; z < 2; z++) {
    let c = y < u(1.0) ? (x % 12 === 0 ? C.woodDark : C.wood) : y < u(1.1) ? C.beamDark
      : (x % 4 === 0 || y % 4 === 0) ? C.plasterShade : y > u(1.7) && y < u(1.85) ? C.bottle1 : C.plaster;
    if (x % u(2) < 2 && y > u(1.1)) c = C.beam;
    if (y > h - 3) c = C.beam;
    g.set(x, y, z, c);
  }
  // a rail of hooks with copper pans and a ladle
  for (let x = 4; x < W - 4; x++) g.set(x, u(2.5), 2, C.metal);
  for (let i = 0; i < Math.floor((W - 12) / 14); i++) {
    const cx = 10 + i * 14;
    for (let y = u(1.9); y < u(2.5); y++) g.set(cx, y, 2, C.metal);
    for (let dy = 0; dy < 6; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + (dy - 3) * (dy - 3) <= 10) g.set(cx + dx, u(1.9) - dy, 3, i % 2 ? 0xc77a43 : 0xb8693a);
  }
  return g;
}

/** A timber arch: two posts and a beam, the doorway between two rooms without a wall in the camera's way. */
export function archway(span: number, H: number) {
  const S = u(span), h = u(H);
  const g = new VoxelBuilder(4, h, S);
  for (let y = 0; y < h; y++) for (let x = 0; x < 4; x++) { for (let z = 0; z < 3; z++) g.set(x, y, z, C.beamDark); for (let z = S - 3; z < S; z++) g.set(x, y, z, C.beamDark); }
  for (let y = h - u(0.3); y < h; y++) for (let x = 0; x < 4; x++) for (let z = 0; z < S; z++) g.set(x, y, z, (z % 8 === 0) ? C.beamDark : C.beam);
  // a little sign over the arch: a painted loaf
  for (let y = h - u(0.75); y < h - u(0.32); y++) for (let z = (S >> 1) - 7; z < (S >> 1) + 7; z++) g.set(4 > 3 ? 3 : 0, y, z, C.woodLight);
  for (let y = h - u(0.66); y < h - u(0.42); y++) for (let z = (S >> 1) - 4; z < (S >> 1) + 4; z++) g.set(3, y, z, C.gold);
  return g;
}

// ---------- the cellar under the kitchen ----------

/**
 * The cellar: big pale stone flags, and two stone walls (back −z, left −x) of coursed blocks with a low vault of
 * timber ribs on top. Light stone keeps it in the same parchment tone as the rooms above.
 */
export function cellarShell(w: number, d: number, H: number) {
  const W = u(w), D = u(d), h = u(H);
  const g = new VoxelBuilder(W, h, D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const row = z >> 3, seam = z % 8 === 0 || (x + row * 5) % 12 === 0;
    const k = (((x + row * 5) / 12 | 0) * 7 + row * 11) % 4;
    g.set(x, 0, z, seam ? C.cobbleGap : [C.stoneLight, C.cobble, C.stone, mixC(C.stoneLight, C.cobbleAlt, 0.5)][k]);
  }
  const block = (a: number, y: number) => {
    const course = y >> 2, off = course % 2 ? 6 : 0;
    if (y % 4 === 0 || (a + off) % 12 === 0) return C.cobbleGap;
    const k = (((a + off) / 12 | 0) * 5 + course * 3) % 4;
    return [C.stoneLight, C.stone, C.cobble, mixC(C.stone, C.stoneDark, 0.25)][k];
  };
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < W; x++) for (let z = 0; z < 2; z++) g.set(x, y, z, x % u(2) < 3 && y > h - u(0.9) ? C.beamDark : y > h - 3 ? C.beam : block(x, y));
    for (let z = 0; z < D; z++) for (let x = 0; x < 2; x++) g.set(x, y, z, z % u(2) < 3 && y > h - u(0.9) ? C.beamDark : y > h - 3 ? C.beam : block(z, y));
  }
  // a little barred window high on the back wall: daylight from the yard
  for (let y = h - u(1.25); y < h - u(0.75); y++) for (let x = u(w * 0.62); x < u(w * 0.62) + u(0.8); x++) {
    const bar = (x - u(w * 0.62)) % 4 === 1;
    g.set(x, y, 0, bar ? C.metal : C.glassLight); g.set(x, y, 1, bar ? C.metal : C.glass);
  }
  return g;
}

/** A trapdoor flush with the floor: planks, two iron straps and a ring. */
export function trapdoor() {
  const S = u(0.9);
  const g = new VoxelBuilder(S, 1, S);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const edge = x === 0 || z === 0 || x === S - 1 || z === S - 1;
    const strap = z === 3 || z === S - 4;
    g.set(x, 0, z, edge ? C.beamDark : strap ? C.stoneDark : x % 4 === 0 ? C.woodDark : C.wood);
  }
  g.fillBox((S >> 1) - 1, 0, (S >> 1) - 1, (S >> 1) + 1, 0, (S >> 1) + 1, C.gold);
  return g;
}

/** A ladder leaning up to the hatch (rails along y, rungs along x). */
export function ladder(H: number) {
  const W = u(0.6), h = u(H);
  const g = new VoxelBuilder(W, h, 3);
  for (let y = 0; y < h; y++) { g.set(0, y, 1, C.woodDark); g.set(1, y, 1, C.woodDark); g.set(W - 1, y, 1, C.woodDark); g.set(W - 2, y, 1, C.woodDark); }
  for (let y = 4; y < h; y += 6) for (let x = 2; x < W - 2; x++) { g.set(x, y, 1, C.wood); g.set(x, y, 2, C.wood); }
  return g;
}

/** Shelves of glass jars, each holding a softly glowing captured monster. */
export function jarShelf(len: number) {
  const g = new VoxelBuilder(u(len), u(2.2), u(0.5));
  const w = u(len), d = u(0.5);
  for (const y of [u(0.1), u(0.8), u(1.5)]) g.fillBox(0, y, 0, w - 1, y + 1, d - 1, C.woodDark);
  g.fillBox(0, 0, 0, 1, u(2.1), d - 1, C.beamDark);
  g.fillBox(w - 2, 0, 0, w - 1, u(2.1), d - 1, C.beamDark);
  const glow = [0x9fe0b8, 0xd8a8ff, 0xffc98a, 0x9fd8ff, 0xffa8b8];
  let i = 0;
  for (const y of [u(0.1) + 2, u(0.8) + 2, u(1.5) + 2]) for (let x = 3; x < w - 5; x += 6) {
    const c = glow[(i++ * 3) % glow.length];
    for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 4; xx++) for (let zz = 2; zz < 6; zz++) {
      const rim = xx === 0 || xx === 3 || zz === 2 || zz === 5;
      if (yy === 6) g.set(x + xx, y + yy, zz, C.woodLight); // lid
      else if (rim) g.set(x + xx, y + yy, zz, mixC(C.glass, c, 0.45));
      else g.set(x + xx, y + yy, zz, mixC(c, C.ink, 0.15), yy === 3 && xx === 1 && zz === 3); // one glowing eye-spark
    }
  }
  return g;
}

/** The Keeper's great cask on its cradle, a brass tap glowing with Hearthlight (axis along z). */
export function bigCask() {
  const L = u(1.5), R = u(0.55);
  const g = new VoxelBuilder(u(1.2), u(1.35), L);
  const cx = u(0.6), cy = u(0.72);
  for (let z = 0; z < L; z++) for (let y = 0; y < u(1.35); y++) for (let x = 0; x < u(1.2); x++) {
    const r = Math.hypot(x - cx, y - cy), bulge = R + (z > 3 && z < L - 4 ? 1 : 0);
    if (r > bulge) continue;
    const hoop = z % 8 === 1 || z === 2 || z === L - 3;
    g.set(x, y, z, hoop ? C.metal : r > bulge - 1.2 ? C.wood : (z === 0 || z === L - 1) ? C.woodLight : C.wood);
  }
  for (const z of [3, L - 4]) g.fillBox(0, 0, z, u(1.2) - 1, 2, z + 1, C.beamDark); // cradle
  g.fillBox(u(1.2) - 3, cy - 1, L - 1, u(1.2) - 2, cy + 1, L - 1, C.gold); // tap (front face)
  g.set(cx, cy - 4, L - 1, C.ember, true); g.set(cx, cy - 5, L - 1, C.fire1, true);
  return g;
}

/** A straw sparring dummy on a post, with a wooden shield. */
export function dummy() {
  const g = new VoxelBuilder(u(0.8), u(1.9), u(0.5));
  const cx = u(0.4);
  g.fillBox(cx - 4, 0, 2, cx + 4, 1, 6, C.woodDark); // base
  g.fillBox(cx - 1, 2, 3, cx, u(1.1), 4, C.beamDark); // post
  for (let y = u(0.8); y < u(1.5); y++) for (let x = cx - 4; x <= cx + 3; x++) for (let z = 1; z < 7; z++) g.set(x, y, z, (y + x) % 5 === 0 ? 0xc9a046 : 0xe2c27a); // straw body
  g.fillBox(cx - 7, u(1.3), 3, cx + 6, u(1.36), 4, C.woodDark); // arms
  for (let y = u(1.5); y < u(1.85); y++) for (let x = cx - 3; x <= cx + 2; x++) for (let z = 2; z < 6; z++) g.set(x, y, z, 0xe2c27a); // head
  g.fillBox(cx - 2, u(1.05), 7, cx + 1, u(1.3), 7, C.seal); // a red target patch
  return g;
}

/** Sacks of flour and grain slumped together. */
export function sacks() {
  const g = new VoxelBuilder(u(1.0), u(0.6), u(0.7));
  for (const [ox, oz, s] of [[2, 2, 6], [9, 3, 5], [5, 7, 5]]) for (let y = 0; y < s * 1.6; y++) {
    const r = s * (1 - Math.pow(y / (s * 1.6), 3) * 0.6);
    g.fillCylinderY(ox + s, y, y, oz + s * 0.6, Math.max(1, r * 0.6), y > s * 1.4 ? C.paperShade : C.paper);
  }
  return g;
}

/** A straw mat on the floor. */
export function strawMat(w: number, d: number) {
  const g = new VoxelBuilder(u(w), 1, u(d));
  for (let z = 0; z < u(d); z++) for (let x = 0; x < u(w); x++) {
    const edge = x < 1 || z < 1 || x >= u(w) - 1 || z >= u(d) - 1;
    g.set(x, 0, z, edge ? 0xb08a4a : (x + z * 2) % 6 < 3 ? 0xe2c27a : 0xd2b066);
  }
  return g;
}

/** A cobweb across a wall corner (a flat fan facing +z). */
export function cobweb() {
  const S = u(0.7);
  const g = new VoxelBuilder(S, S, 1);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x, S - 1 - y), a = Math.atan2(S - 1 - y, x);
    if (r > S) continue;
    if (Math.round(r) % 4 === 0 || Math.abs(Math.sin(a * 3)) < 0.08) g.set(x, y, 0, 0xf7f3ea);
  }
  return g;
}
