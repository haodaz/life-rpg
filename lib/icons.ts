// One drawn icon set for the whole realm (web, battle cards, the hero's room), so nothing leans on emoji.
// Line icons on a 24-unit grid, stroked in the ink colour; each is one SVG path string (also usable with Path2D).
import type { Slot } from "./engine";

export const ICONS = {
  sword: "M14.5 17.5L3 6V3h3l11.5 11.5 M13 19l6-6 M16 16l4 4 M19 21l2-2",
  letter: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 7l-10 6L2 7",
  bed: "M2 4v16 M2 8h18a2 2 0 0 1 2 2v10 M2 17h20 M6 8v9",
  mug: "M17 11h1a3 3 0 0 1 0 6h-1 M9 12v6 M13 12v6 M5 8h12v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z M6 8a3 3 0 0 1 3-3 3 3 0 0 1 4-1 3 3 0 0 1 4 4",
  house: "M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  lantern: "M9 3h6 M12 3v2 M8 7h8l1 3v8l-1 2H8l-1-2v-8z M7 10h10 M7 18h10 M12 12c1.2 1.1 1.2 2.9 0 4-1.2-1.1-1.2-2.9 0-4z",
  scroll: "M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4 M19 17V5a2 2 0 0 0-2-2H4",
  lock: "M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4",
  flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z",
  coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 6.5v11 M14.5 9h-3.8a1.7 1.7 0 0 0 0 3.4h2.6a1.7 1.7 0 0 1 0 3.4H9.5",
  check: "M4 12.5l5 5L20 6.5",
  close: "M6 6l12 12 M18 6L6 18",
  trap: "M3 18h18 M4 18l2.5-7 2.5 7 2.5-7 2.5 7 2.5-7 2.5 7 M12 18v3",
  pack: "M5 10a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2 M8 21v-5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v5 M8 11h8",
  pouch: "M9 3h6l-2 3h-2z M8.5 7h7c3 2 5 6 4 10-.8 3-3.8 4-7.5 4s-6.7-1-7.5-4c-1-4 1-8 4-10z M14 12h-3a1.25 1.25 0 0 0 0 2.5h2a1.25 1.25 0 0 1 0 2.5h-3",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
  potion: "M10 3h4 M10.5 3v5l-5 8.2A3 3 0 0 0 8.1 21h7.8a3 3 0 0 0 2.6-4.8L13.5 8V3 M7.3 14h9.4",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  treat: "M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z M17 10h1.5a2.5 2.5 0 0 1 0 5H17 M8.5 2.5c0 1 1 1 1 2s-1 1-1 2 M12.5 2.5c0 1 1 1 1 2s-1 1-1 2 M4 21.5h14",
  helm: "M5 14a7 7 0 0 1 14 0v6h-5v-4.5h-4V20H5z M12 7V3.5 M9 3.5h6",
  tunic: "M8 3L3 6l2 5 3-1v11h8V10l3 1 2-5-5-3c0 2-1.8 3-4 3S8 5 8 3z",
  glove: "M7 21v-4l-3.2-5a1.5 1.5 0 0 1 2.6-1.5L8 12V5.5a1.5 1.5 0 0 1 3 0V10 M11 9.5V4.5a1.5 1.5 0 0 1 3 0V10 M14 10V5.5a1.5 1.5 0 0 1 3 0V11 M17 11V8a1.5 1.5 0 0 1 3 0v7c0 3.3-2.2 6-5.5 6H7",
  amulet: "M6 3c0 5 3 8 6 9 3-1 6-4 6-9 M12 12l3.5 4.5L12 21l-3.5-4.5z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  menu: "M4 7h16 M4 12h16 M4 17h16",
  mirror: "M12 2.5c3.6 0 6 3 6 7.2S15.6 17 12 17s-6-3.1-6-7.3S8.4 2.5 12 2.5z M12 17v4.5 M8.5 21.5h7 M9.5 7.5c.6-1.2 1.5-1.8 2.5-2",
} as const;

export type IconName = keyof typeof ICONS;

/** Gear is drawn by the slot it fills. */
export const SLOT_ICON: Record<Slot, IconName> = { head: "helm", body: "tunic", hands: "glove", weapon: "sword", trinket: "amulet" };
/** Merchant wares by item id. */
export const ITEM_ICON: Record<string, IconName> = { potion: "potion", scroll: "scroll", shield: "shield", treat: "treat", mirror: "mirror" };
