// Pixel characters as code: each figure is painted rectangle by rectangle on a small canvas, then outlined.
// Frames: 3 directions (down, up, side; side is mirrored for left) x 3 poses (idle, step A, step B).
export const FW = 24; // frame width in pixels
export const FH = 32; // frame height in pixels
export type Dir = "down" | "up" | "side";
const DIRS: Dir[] = ["down", "up", "side"];

type Paint = (r: (x: number, y: number, w: number, h: number, c: string) => void, dir: Dir, step: number) => void;
const OUTLINE = "#3b2a22";

/** Paints a sheet (rows = directions, cols = poses) and returns the canvas. */
function sheet(paint: Paint): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = FW * 3;
  cv.height = FH * 3;
  const ctx = cv.getContext("2d")!;
  DIRS.forEach((dir, row) => {
    for (let col = 0; col < 3; col++) {
      const ox = col * FW, oy = row * FH;
      const r = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
      paint(r, dir, col);
    }
  });
  outline(ctx, cv.width, cv.height);
  return cv;
}

/** One-pixel dark outline around every opaque shape, the classic sprite look. */
function outline(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img.data[(y * w + x) * 4 + 3]);
  const out: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (a(x, y)) continue;
    if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) out.push(x, y);
  }
  ctx.fillStyle = OUTLINE;
  for (let i = 0; i < out.length; i += 2) ctx.fillRect(out[i], out[i + 1], 1, 1);
}

const legs = (r: Parameters<Paint>[0], step: number, pants: string, boot: string, side: boolean) => {
  const a = step === 1 ? -1 : step === 2 ? 1 : 0;
  if (side) {
    r(10 + a, 24, 3, 5, pants); r(12 - a, 24, 3, 5, pants);
    r(10 + a, 29, 4, 2, boot); r(12 - a, 29, 4, 2, boot);
    return;
  }
  r(9, 24, 3, 5 + (a < 0 ? -1 : 0), pants); r(13, 24, 3, 5 + (a > 0 ? -1 : 0), pants);
  r(9, 29 + (a < 0 ? -1 : 0), 3, 2, boot); r(13, 29 + (a > 0 ? -1 : 0), 3, 2, boot);
};

/** The hero: the hooded Wanderer from the concept art (cream cloak, brick-red scarf, sage tunic). */
export const heroSheet = () => sheet((r, dir, step) => {
  const cloak = "#f3ead8", cloakS = "#d9ccb2", scarf = "#b0322a", scarfL = "#d0574d", tunic = "#9cb98a", tunicS = "#7d9c6c";
  const skin = "#f5d6c0", skinS = "#e2b89c", hair = "#7a4b2e", pants = "#e8dcc2", boot = "#6b4430", strap = "#8a5a3c", bag = "#a5683f";
  const bob = step === 0 ? 0 : 1;
  const y0 = bob;
  if (dir === "side") {
    legs(r, step, pants, boot, true);
    r(8, 14 + y0, 9, 11, tunic); r(8, 20 + y0, 9, 1, scarf);
    r(6, 13 + y0, 5, 13, cloak); r(6, 13 + y0, 2, 13, cloakS); // cloak back
    r(14, 15 + y0, 3, 6, skin); // arm
    r(9, 4 + y0, 9, 10, cloak); r(9, 4 + y0, 3, 10, cloakS); // hood
    r(13, 7 + y0, 5, 6, skin); r(13, 6 + y0, 5, 2, hair); r(16, 9 + y0, 1, 1, "#2b2320");
    r(10, 13 + y0, 8, 2, scarf); r(8, 14 + y0, 3, 4, scarfL);
    return;
  }
  legs(r, step, pants, boot, false);
  r(7, 14 + y0, 11, 11, dir === "up" ? cloak : tunic);
  if (dir === "down") { r(7, 14 + y0, 2, 11, tunicS); r(7, 20 + y0, 11, 1, scarf); r(15, 15 + y0, 1, 7, strap); r(15, 21 + y0, 3, 3, bag); }
  r(5, 13 + y0, 3, 13, cloak); r(17, 13 + y0, 3, 13, cloak); r(5, 13 + y0, 1, 13, cloakS); r(19, 13 + y0, 1, 13, cloakS);
  r(5, 22 + y0, 2, 3, skin); r(18, 22 + y0, 2, 3, skin); // hands
  // head + hood
  r(7, 3 + y0, 11, 11, cloak); r(7, 3 + y0, 2, 11, cloakS); r(9, 2 + y0, 7, 1, cloak);
  if (dir === "down") {
    r(9, 6 + y0, 7, 7, skin); r(9, 12 + y0, 7, 1, skinS); r(9, 5 + y0, 7, 2, hair); r(9, 7 + y0, 1, 1, hair);
    r(10, 9 + y0, 1, 2, "#2b2320"); r(14, 9 + y0, 1, 2, "#2b2320"); r(10, 11 + y0, 1, 1, "#eaa79a"); r(14, 11 + y0, 1, 1, "#eaa79a");
  } else {
    r(8, 4 + y0, 9, 9, cloakS); r(9, 5 + y0, 7, 7, cloak);
  }
  r(7, 13 + y0, 11, 2, scarf); r(8, 13 + y0, 4, 1, scarfL);
  if (dir === "up") { r(13, 15 + y0, 3, 5, scarf); r(10, 16 + y0, 1, 8, cloakS); r(14, 21 + y0, 1, 4, cloakS); }
  // cloak folds and light
  r(6, 17 + y0, 1, 7, cloakS); r(18, 16 + y0, 1, 8, "#fffaf0"); r(17, 24 + y0, 2, 1, cloakS);
  r(9, 3 + y0, 6, 1, "#fffaf0"); // hood rim catches the light
  if (dir === "down") { r(15, 6 + y0, 1, 6, skinS); r(12, 11 + y0, 1, 1, skinS); }
  r(9, 29 + (step === 1 ? -1 : 0), 1, 1, "#9a6a4a"); r(13, 29 + (step === 2 ? -1 : 0), 1, 1, "#9a6a4a");
});

/** The Keeper: an elf in sage robes with silver braids, holding a glowing lantern. */
export const keeperSheet = () => sheet((r, dir, step) => {
  const robe = "#a9c29a", robeS = "#86a477", trim = "#f1e6cf", hair = "#e6e2d6", hairS = "#c9c3b4", skin = "#f5d6c0", gold = "#d9a43a", glow = "#ffe08a";
  const y0 = step === 2 ? 1 : 0;
  r(6, 14 + y0, 13, 17 - y0, robe); r(6, 14 + y0, 3, 17 - y0, robeS); r(11, 14 + y0, 3, 17 - y0, trim);
  r(4, 15 + y0, 3, 9, robe); r(18, 15 + y0, 3, 9, robe);
  r(7, 4 + y0, 11, 10, hair); r(7, 4 + y0, 2, 10, hairS); r(6, 10 + y0, 2, 8, hair); r(17, 10 + y0, 2, 8, hair);
  if (dir !== "up") {
    r(9, 6 + y0, 7, 7, skin); r(9, 5 + y0, 7, 2, hair); r(7, 8 + y0, 2, 2, skin); r(16, 8 + y0, 2, 2, skin); // ears
    r(10, 9 + y0, 1, 1, "#2b2320"); r(14, 9 + y0, 1, 1, "#2b2320"); r(9, 4 + y0, 7, 1, gold);
  }
  // lantern
  r(19, 22 + y0, 4, 5, glow); r(19, 21 + y0, 4, 1, gold); r(20, 19 + y0, 2, 2, gold);
});

/** The merchant: a round hooded trader in brown with a big pack. */
export const merchantSheet = () => sheet((r, dir, step) => {
  const robe = "#a5683f", robeS = "#8a5a3c", hood = "#7a4b2e", skin = "#f0c9a8", beard = "#e8dcc2", pack = "#c99a6b", gold = "#d9a43a";
  const y0 = step === 2 ? 1 : 0;
  r(17, 12 + y0, 6, 12, pack); r(17, 12 + y0, 6, 1, gold);
  r(5, 14 + y0, 14, 17 - y0, robe); r(5, 14 + y0, 3, 17 - y0, robeS); r(5, 21 + y0, 14, 2, gold);
  r(6, 3 + y0, 12, 12, hood); r(9, 7 + y0, 7, 6, skin); r(9, 11 + y0, 7, 4, beard);
  r(10, 9 + y0, 1, 1, "#2b2320"); r(14, 9 + y0, 1, 1, "#2b2320"); r(12, 10 + y0, 1, 1, "#d99a7a");
});

/** The little dragon asleep by the fire (side view, breathing). */
export const dragonSheet = () => sheet((r, _dir, step) => {
  const g = "#8cc47a", gS = "#6aa35a", belly = "#f2e6b8", wing = "#b7dca0", horn = "#f1e6cf";
  const b = step === 1 ? 1 : 0;
  r(3, 22 - b, 16, 8 + b, g); r(3, 26, 16, 4, gS); r(6, 27, 10, 3, belly); // body curled
  r(16, 20 - b, 6, 7, g); r(19, 22 - b, 1, 1, "#2b2320"); r(17, 18 - b, 1, 2, horn); r(20, 18 - b, 1, 2, horn); // head, closed eye
  r(1, 25, 4, 3, g); r(0, 27, 2, 2, gS); // tail
  r(6, 17 - b, 8, 5, wing); r(7, 16 - b, 5, 1, wing);
});

export const FRAME = { cols: 3, rows: 3, dirs: DIRS };

/** Villagers and patrons: one painter, many outfits. */
export const villagerSheet = (o: { top: string; topS: string; hair: string; skin?: string; hat?: string; apron?: string }) => sheet((r, dir, step) => {
  const skin = o.skin ?? "#f2cdb0", pants = "#6b4f3c", boot = "#4a3426";
  const y0 = step === 0 ? 0 : 1;
  legs(r, step, pants, boot, dir === "side");
  if (dir === "side") {
    r(8, 14 + y0, 9, 11, o.top); r(8, 14 + y0, 2, 11, o.topS); r(14, 15 + y0, 3, 6, skin);
    r(9, 5 + y0, 9, 9, skin); r(9, 4 + y0, 9, 4, o.hair); r(9, 4 + y0, 3, 8, o.hair); r(16, 9 + y0, 1, 1, "#2b2320");
    if (o.hat) r(8, 2 + y0, 11, 3, o.hat);
    return;
  }
  r(7, 14 + y0, 11, 11, o.top); r(7, 14 + y0, 2, 11, o.topS);
  if (o.apron && dir === "down") r(9, 17 + y0, 7, 8, o.apron);
  r(5, 15 + y0, 2, 8, o.top); r(18, 15 + y0, 2, 8, o.top); r(5, 22 + y0, 2, 2, skin); r(18, 22 + y0, 2, 2, skin);
  r(8, 4 + y0, 9, 10, dir === "up" ? o.hair : skin);
  r(8, 3 + y0, 9, 3, o.hair); r(8, 3 + y0, 2, 7, o.hair); r(15, 3 + y0, 2, 7, o.hair);
  if (dir === "down") { r(10, 9 + y0, 1, 2, "#2b2320"); r(14, 9 + y0, 1, 2, "#2b2320"); r(10, 11 + y0, 1, 1, "#eaa79a"); r(14, 11 + y0, 1, 1, "#eaa79a"); }
  if (o.hat) r(7, 1 + y0, 11, 3, o.hat);
  r(10, 3 + y0, 4, 1, "rgba(255,255,255,0.35)");
  r(12, 16 + y0, 1, 6, o.topS);
});
