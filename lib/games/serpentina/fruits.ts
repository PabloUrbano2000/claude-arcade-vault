/**
 * SERPENTINA fruits (SPEC 10): original 10×10 pixel art, drawn on the canvas.
 * No images: every fruit is a matrix of characters, one per pixel, and a color per character.
 */

export type FruitKind = "apple" | "cherry" | "lemon" | "orange" | "watermelon" | "grape";

export const FRUIT_KINDS: readonly FruitKind[] = ["apple", "cherry", "lemon", "orange", "watermelon", "grape"];

/** One string per row, one character per pixel. "." is transparent. */
export interface FruitSprite {
  /** 10 strings of 10 characters. */
  pixels: readonly string[];
  /** Character → color. The body color comes first: it is the only one drawn with the halo. */
  colors: Readonly<Record<string, string>>;
  /** Halo color: the body color. */
  glow: string;
}

/** Arcade Vault palette: same values as the tokens in app/globals.css, which a canvas cannot read. */
const PALETTE = {
  red: "#ff3b5c", // neon red (CASCADA)
  magenta: "#ff006e", // --magenta
  yellow: "#f5ff00", // --yellow
  orange: "#ff8200", // accent orange (Asteroides' flame)
  green: "#00ff88", // --green
  /** Neon purple for the grape. Only this game uses it: it is not a token of app/globals.css. */
  purple: "#b14dff",
  stem: "#8a8fb5", // --ink-dim
  shine: "#e6e9ff", // --ink
  seed: "#000",
} as const;

export const FRUIT_SPRITES: Readonly<Record<FruitKind, FruitSprite>> = {
  // Round with a dip on top, a gray stem and a green leaf.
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
    colors: { r: PALETTE.red, g: PALETTE.green, s: PALETTE.stem, w: PALETTE.shine },
    glow: PALETTE.red,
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
    colors: { c: PALETTE.magenta, g: PALETTE.green, w: PALETTE.shine },
    glow: PALETTE.magenta,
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
    colors: { y: PALETTE.yellow, w: PALETTE.shine },
    glow: PALETTE.yellow,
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
    colors: { o: PALETTE.orange, g: PALETTE.green, w: PALETTE.shine },
    glow: PALETTE.orange,
  },
  // A wedge: red flesh, black seeds and a green rind along the curved edge.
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
    colors: { p: PALETTE.red, g: PALETTE.green, k: PALETTE.seed },
    glow: PALETTE.red,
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
    colors: { u: PALETTE.purple, g: PALETTE.green, w: PALETTE.shine },
    glow: PALETTE.purple,
  },
};

/** Random among the 6 kinds, never the same as `previous`. Without `previous`, among all 6. */
export function nextFruitKind(previous: FruitKind | null, random: () => number = Math.random): FruitKind {
  const candidates = FRUIT_KINDS.filter((kind) => kind !== previous);
  return candidates[Math.floor(random() * candidates.length)];
}
