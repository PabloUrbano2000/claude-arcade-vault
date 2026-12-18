/**
 * SERPENTINA fruits (SPEC 10): original 10×10 pixel art, drawn on the canvas.
 * No images: every fruit is a matrix of characters, one per pixel, and a part per character.
 * The colors of the parts depend on the skin and live in skins.ts (SPEC 12).
 */

export type FruitKind = "apple" | "cherry" | "lemon" | "orange" | "watermelon" | "grape";

export const FRUIT_KINDS: readonly FruitKind[] = ["apple", "cherry", "lemon", "orange", "watermelon", "grape"];

/** One string per row, one character per pixel. "." is transparent. */
export interface FruitSprite {
  /** 10 strings of 10 characters. */
  pixels: readonly string[];
  /**
   * Character → part of the fruit (SPEC 12). Each skin's palette (skins.ts) gives every part its
   * color. The body comes first: it is the only part drawn with the halo.
   */
  parts: Readonly<Record<string, string>>;
}

export const FRUIT_SPRITES = {
  // Round with a dip on top, a stem and a leaf.
  apple: {
    pixels: [
      "....s.gg..",
      "....sgg...",
      ".rrrsrrrr.",
      "rrwrrrrrrr",
      "rwwrrrrrrr",
      "rwrrrrrrrr",
      "rrrrrrrrrr",
      ".rrrrrrrr.",
      "..rrrrrr..",
      "..rrr.rrr.",
    ],
    parts: { r: "body", g: "leaf", s: "stem", w: "shine" },
  },
  // Two cherries hanging from stems that meet at the top.
  cherry: {
    pixels: [
      "......gg..",
      ".....g.g..",
      "....g..g..",
      "..gg...g..",
      ".ccc...g..",
      "cwccc.ccc.",
      "cwccccwccc",
      "ccccccwccc",
      ".ccc.ccccc",
      "......ccc.",
    ],
    parts: { c: "body", g: "stem", w: "shine" },
  },
  // Flat oval, twice as wide as tall, with a pointed nub on each end.
  lemon: {
    pixels: [
      "..........",
      "..........",
      "..........",
      "..yyyyyy..",
      ".ywwyyyyy.",
      "yywyyyyyyy",
      ".yyyyyyyy.",
      "..yyyyyy..",
      "..........",
      "..........",
    ],
    parts: { y: "body", w: "shine" },
  },
  // Round, with a leaf on top.
  orange: {
    pixels: [
      ".....ggg..",
      "....gg....",
      "..oooooo..",
      ".owwooooo.",
      "owwooooooo",
      "owoooooooo",
      "oooooooooo",
      "oooooooooo",
      ".oooooooo.",
      "..oooooo..",
    ],
    parts: { o: "body", g: "leaf", w: "shine" },
  },
  // A wedge: flesh, seeds and a rind along the curved edge.
  watermelon: {
    pixels: [
      "..........",
      "pppppppppp",
      "gpkppppkpg",
      "gppppppppg",
      ".gpppkppg.",
      ".gppppppg.",
      "..gppppg..",
      "...gppg...",
      "....gg....",
      "..........",
    ],
    parts: { p: "body", g: "rind", k: "seed" },
  },
  // A bunch that narrows downwards, with a stem and a shine on each grape.
  grape: {
    pixels: [
      ".....g....",
      "....gggg..",
      "..uuuuuu..",
      ".uwuuwuuu.",
      ".uuuuuuuu.",
      "..uwuuwu..",
      "..uuuuuu..",
      "...uwuu...",
      "...uuuu...",
      "....uu....",
    ],
    parts: { u: "body", g: "stem", w: "shine" },
  },
} as const satisfies Readonly<Record<FruitKind, FruitSprite>>;

type PartsOf<K extends FruitKind> = (typeof FRUIT_SPRITES)[K]["parts"];

/** The parts a fruit is drawn with, e.g. "body" | "leaf" | "stem" | "shine" for the apple. */
export type FruitPart<K extends FruitKind> = Extract<PartsOf<K>[keyof PartsOf<K>], string>;

/** Random among the 6 kinds, never the same as `previous`. Without `previous`, among all 6. */
export function nextFruitKind(previous: FruitKind | null, random: () => number = Math.random): FruitKind {
  const candidates = FRUIT_KINDS.filter((kind) => kind !== previous);
  return candidates[Math.floor(random() * candidates.length)];
}
