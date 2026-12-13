// The hero standee palette. scripts/pixelize_hero.mjs locks every pixel to one of these ramps; the creator
// recolours a part by swapping its ramp for another of the same length (darkest to lightest).
export const HERO_RAMPS = {
  ink: ["#24170f", "#3a2619", "#553a28"],
  skin: ["#9c6248", "#bd7d5e", "#d99c7a", "#eebb98", "#f8d6bb", "#fdeadb"],
  hair: ["#3f2414", "#5e361d", "#804b28", "#a2653a", "#c08453", "#d9a676"],
  leather: ["#4a2f1f", "#69442b", "#8a5c3b", "#a8774f", "#c39467", "#dbb388"],
  tunic: ["#3e5a37", "#56744b", "#6f8f61", "#8eab7c", "#b0c79c", "#d2e1c0"],
  cloak: ["#5a1714", "#7d231c", "#a03427", "#bf4d38", "#d86f53", "#eb9778"],
  cloth: ["#8f8068", "#ad9f84", "#c8bc9f", "#dfd5bb", "#efe8d4", "#fbf7ec"],
  gold: ["#7c5711", "#a77b1b", "#cfa22e", "#e9c656", "#f6e192"],
  steel: ["#4d4c4f", "#6f6e70", "#949390", "#bab7b0", "#dcd9d1"],
  eye: ["#16243a", "#2b4466"],
  blush: ["#d98a7c", "#e8a08f", "#f2bba9"],
  // race skins: only the race that has them is pixelized with them (scripts/pixelize_hero.mjs --skin=)
  fur: ["#6e3311", "#974617", "#bf5f1f", "#db7f30", "#eca253", "#f6c78a"],
  scale: ["#121b45", "#1c2c68", "#2a418c", "#3d5aad", "#5b7cc9", "#88a3de"],
} as const;

export type Part = "hair" | "tunic" | "cloak" | "fur" | "scale";

/** Colour choices for each swappable part; every option is a ramp the same length as the part's own. */
export const SWATCHES: Record<Part, { name: string; ramp: string[] }[]> = {
  fur: [
    { name: "Ginger", ramp: [...HERO_RAMPS.fur] },
    { name: "Snow", ramp: ["#7d7a86", "#9d9aa6", "#bbb8c2", "#d6d3db", "#ebe9ee", "#faf9fb"] },
    { name: "Ash", ramp: ["#33343b", "#4a4b54", "#63646e", "#7e7f89", "#9c9da6", "#bfc0c7"] },
    { name: "Ink", ramp: ["#121218", "#1c1c25", "#282834", "#373745", "#4b4b5c", "#666679"] },
    { name: "Cocoa", ramp: ["#3b2416", "#54331f", "#6f452b", "#8b5b3a", "#a8774f", "#c69a70"] },
    { name: "Honey", ramp: ["#7a5414", "#9e701d", "#c08f2b", "#dbad44", "#ebc86c", "#f6e09f"] },
  ],
  scale: [
    { name: "Sapphire", ramp: [...HERO_RAMPS.scale] },
    { name: "Crimson", ramp: ["#4a0f14", "#6d1820", "#92242c", "#b5393c", "#d05a55", "#e68a7e"] },
    { name: "Emerald", ramp: ["#0e3a26", "#145236", "#1d6d48", "#2b8a5e", "#47a87a", "#78c79e"] },
    { name: "Gold", ramp: ["#5e4108", "#80590d", "#a67515", "#c99424", "#e2b442", "#f2d67d"] },
    { name: "Onyx", ramp: ["#121216", "#1e1e25", "#2c2c36", "#3d3d4a", "#555565", "#737386"] },
    { name: "Pearl", ramp: ["#6f6a7a", "#8f8a9a", "#ada8b8", "#c9c5d2", "#e0dde7", "#f4f2f8"] },
  ],
  hair: [
    { name: "Chestnut", ramp: [...HERO_RAMPS.hair] },
    { name: "Raven", ramp: ["#141218", "#211d27", "#302a38", "#433b4d", "#5a5066", "#776b84"] },
    { name: "Wheat", ramp: ["#7a5316", "#9c7024", "#bf9238", "#d9b252", "#ebcd78", "#f7e4a8"] },
    { name: "Ember", ramp: ["#5c1a0f", "#822916", "#a83c1f", "#c95a2c", "#e07c3f", "#f0a160"] },
    { name: "Frost", ramp: ["#5d6578", "#7d8699", "#9ea7b8", "#bec6d3", "#d9dfe8", "#f0f3f7"] },
    { name: "Moss", ramp: ["#22402f", "#2f5940", "#3f7453", "#55906a", "#73ad86", "#9bc8a6"] },
  ],
  tunic: [
    { name: "Forest", ramp: [...HERO_RAMPS.tunic] },
    { name: "River", ramp: ["#283f63", "#35527c", "#476b97", "#6187b1", "#86a8ca", "#b3cbe2"] },
    { name: "Plum", ramp: ["#45264f", "#5e3569", "#7a4a85", "#9765a1", "#b68abd", "#d6b6da"] },
    { name: "Ash", ramp: ["#35353a", "#4b4b51", "#64646a", "#818187", "#a3a3a8", "#c8c8cc"] },
    { name: "Sand", ramp: ["#6e5a35", "#8a7347", "#a78f5e", "#c3ac7a", "#d9c79c", "#ece0c2"] },
  ],
  cloak: [
    { name: "Crimson", ramp: [...HERO_RAMPS.cloak] },
    { name: "Midnight", ramp: ["#161b33", "#212849", "#2f3862", "#43507f", "#5f6e9e", "#8796bf"] },
    { name: "Royal", ramp: ["#3a1550", "#52206d", "#6c2f8b", "#8946a8", "#a768c2", "#c592d9"] },
    { name: "Pine", ramp: ["#12352b", "#1b4a3c", "#26614f", "#367b65", "#4f967e", "#76b39d"] },
    { name: "Saffron", ramp: ["#7a4307", "#9e5b0d", "#c27716", "#de9628", "#efb64c", "#f8d283"] },
  ],
};
