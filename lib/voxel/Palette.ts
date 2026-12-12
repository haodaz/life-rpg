export const PALETTE = {
  NEUTRAL: [0x2f3b3d, 0x464b4f, 0x5c6163, 0x7b7d77, 0x999991, 0xb5b2ac, 0xd4d0cd, 0xebf0ee],
  SANDSTONE: [0x57483b, 0x6e5f4d, 0x8a7b63, 0xa3987a, 0xbdb395, 0xd6d0b0],
  MAUVE: [0x614257, 0x7a586a, 0x997482, 0xb39196, 0xc9adab, 0xdecbbf],
  SLATE_BLUE: [0x444a66, 0x566178, 0x6c8091, 0x839ea6, 0x99bab5, 0xbed4c8],
  WOOD: [0x5e4452, 0x80575b, 0x9e7565, 0xba9273, 0xd1ae8a],
  CLAY: [0x5c4644, 0x785a55, 0x9c756a, 0xb89184, 0xccad9b],
  CORAL: [0x8f3648, 0xb04a58, 0xcc6764, 0xe38674, 0xe8a68e, 0xebcbbc],
  AMBER: [0x8a3c24, 0x9e5333, 0xbd6f42, 0xd48d57, 0xe0ac6c, 0xe8cd97],
  GOLD: [0x855c22, 0x9e7a36, 0xba9745, 0xccb45c, 0xe3d176, 0xe6dfa1],
  MEADOW: [0x32571d, 0x4b6c2e, 0x6d8740, 0x8aa355, 0xaabd68, 0xcfd496],
  TEAL_FOLIAGE: [0x255461, 0x346c70, 0x4d8a7e, 0x68a88e, 0x8ac290, 0xb7d9a9],
  JADE: [0x255269, 0x336c7a, 0x438c91, 0x5ba9a4, 0x80c2ac, 0xabdbb8],
  SKY: [0x364996, 0x4761ad, 0x5782ba, 0x709fcf, 0x8cbade, 0xadd6e0],
  LAVENDER: [0x46449c, 0x5d59b3, 0x7c75c9, 0xa08fdb, 0xc0aae3, 0xd6caeb],
  WISTERIA: [0x683b8a, 0x864ea6, 0xa46abd, 0xc385d6, 0xd8a3e3, 0xe8c5e6],
  SAKURA: [0x85347a, 0xa8487f, 0xc4668c, 0xdb84a1, 0xe6a3af, 0xebc7ca],
  // Liuli Night Street additions for the dragon-girl roguelike; the 16 ramps above are unchanged.
  CINNABAR: [0x5c1a1f, 0x8a2328, 0xb8322d, 0xd9483a, 0xec6f52, 0xf5a184],
  GILT: [0x6b4a12, 0x96701c, 0xc4982a, 0xe3bd45, 0xf2d978, 0xfaedb0],
  INK: [0x14161f, 0x1f2330, 0x2c3145, 0x3d4560, 0x556080, 0x7585a3],
  // Anime skin for portraits and sprites, sampled from the approved Yinglong concept: warm shadow -> porcelain light.
  SKIN: [0xa98877, 0xc9a898, 0xdcc0b4, 0xf0d2c2, 0xf5ded3, 0xfaeae0],
  // Cheek/knee blush steps that sit between SKIN lights and CORAL, so blush fades instead of banding.
  BLUSH: [0xe3a29c, 0xebb5ac, 0xf1c6bc, 0xf5d3c9],
} as const;

/**
 * Skill glow colors. Emissive voxels and VFX only (emissive channel + bloom),
 * never ordinary surfaces, so they sit outside the ramps.
 */
export const GLOW = {
  THUNDER_CYAN: 0x6ff0e0, // Yinglong: thunder, rain
  EMBER_ORANGE: 0xff8a3d, // Zhulong: flame, day
  HOARD_GOLD: 0xffd75e, // coins, XP pickups, level-up
  VENOM_LIME: 0xb6f04a, // Fafnir: venom
} as const;

/** Signature colors per dragon: [shade, main, light, glow]. */
export const DRAGON_COLORS = {
  yinglong: [PALETTE.JADE[0], PALETTE.JADE[2], PALETTE.JADE[5], GLOW.THUNDER_CYAN],
  zhulong: [PALETTE.INK[1], PALETTE.CINNABAR[1], PALETTE.CINNABAR[3], GLOW.EMBER_ORANGE],
  fafnir: [PALETTE.GILT[0], PALETTE.GILT[2], PALETTE.GILT[4], GLOW.VENOM_LIME],
} as const;

export function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

export function pickRamp(ramp: readonly number[], t: number): [number, number, number] {
  const idx = Math.min(ramp.length - 1, Math.max(0, Math.floor(t * ramp.length)));
  return hexToRgb(ramp[idx]);
}
