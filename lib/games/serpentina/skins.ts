/**
 * SERPENTINA skins (SPEC 12): the only place with the game's colors. A skin only changes how the
 * canvas is drawn; the grid, speeds, collisions and scoring live in entities.ts and engine.ts and
 * never read a palette. The fruits' pixel matrices stay in fruits.ts; their colors live here.
 */

import type { FruitKind, FruitPart } from "@/lib/games/serpentina/fruits";
import type { GameSkins } from "@/lib/games/types";

/** Skin id → name on screen, in the selector's order. */
export const SERPENTINA_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;

export type SerpentinaSkin = keyof typeof SERPENTINA_SKINS;

/** The color of every part of every fruit (fruits.ts). A missing fruit or part does not compile. */
export type FruitColors = { readonly [K in FruitKind]: Readonly<Record<FruitPart<K>, string>> };

/** A line through the cell centers, from the tail to the head (a neon tube). */
export interface BodyCore {
  color: string;
  /** In game units. */
  width: number;
}

/**
 * After each bite, the eaten fruit's body color runs down the snake from the head to the tail:
 * the front segment at full size and the ones behind it smaller and smaller, never blended.
 */
export interface BiteWave {
  /** Segments per second. */
  speed: number;
  /** Segments lit at once, from the front backwards. */
  length: number;
}

export interface SerpentinaPalette {
  background: string;
  /** A dot centered on every inner cell corner. */
  gridDot: string;
  /** Side of the grid dots, in game units. */
  gridDotSize: number;
  /** Line inside the perimeter of the grid. */
  border: string;
  borderWidth: number;
  body: string;
  /** Side and corner radius of the segments, centered in their 20-unit cell. Collisions use the cell. */
  segmentSize: number;
  segmentRadius: number;
  /** A tube along the body, or none. */
  bodyCore: BodyCore | null;
  head: string;
  headGlowColor: string;
  /** shadowBlur in game units; 0 = no glow. The crashed head glows in its own color. */
  headGlow: number;
  crashed: string;
  eye: string;
  /** Side of each eye, in game units. */
  eyeSize: number;
  fruits: FruitColors;
  /** The fruit's halo beats between these blurs, in game units; both 0 = no halo. */
  fruitGlowMin: number;
  fruitGlowMax: number;
  /** The fruit's color running down the body after each bite, or none. */
  biteWave: BiteWave | null;
}

/**
 * Amber phosphor tones for RETRO, darkest to brightest. They are BLOQUE BUSTER's, except #241900
 * (darker than its #3a2800), which keeps the grid dots below every entity.
 */
const AMBER = ["#0c0800", "#241900", "#6e4b00", "#b87d00", "#ffb000", "#ffcc66"] as const;

export const PALETTES: Readonly<Record<SerpentinaSkin, SerpentinaPalette>> = {
  // Today's look (SPEC 09 and 10): the values of the former COLORS, fruits.ts' PALETTE and the
  // drawing constants of entities.ts, unchanged.
  clasico: {
    background: "#000",
    gridDot: "rgba(138, 143, 181, 0.15)", // --ink-dim at 15 %
    gridDotSize: 2,
    border: "rgba(0, 255, 136, 0.35)", // --green at 35 %
    borderWidth: 2,
    body: "#00ff88", // --green (the game's catalog color)
    segmentSize: 18,
    segmentRadius: 4,
    bodyCore: null,
    head: "#9dffd0", // --green, lighter
    headGlowColor: "#9dffd0",
    headGlow: 14,
    crashed: "#ff3b5c", // neon red (CASCADA)
    eye: "#000",
    eyeSize: 3,
    // Details: leaves, stems and rind in --green, the apple's stem in --ink-dim, shines in --ink.
    fruits: {
      // Body: neon red (CASCADA).
      apple: { body: "#ff3b5c", leaf: "#00ff88", stem: "#8a8fb5", shine: "#e6e9ff" },
      // Body: --magenta.
      cherry: { body: "#ff006e", stem: "#00ff88", shine: "#e6e9ff" },
      // Body: --yellow.
      lemon: { body: "#f5ff00", shine: "#e6e9ff" },
      // Body: accent orange (Asteroides' flame).
      orange: { body: "#ff8200", leaf: "#00ff88", shine: "#e6e9ff" },
      // Flesh: neon red (CASCADA); black seeds.
      watermelon: { body: "#ff3b5c", rind: "#00ff88", seed: "#000" },
      // Body: neon purple. Only this game uses it, so it is not a token of app/globals.css (SPEC 10).
      grape: { body: "#b14dff", stem: "#00ff88", shine: "#e6e9ff" },
    },
    fruitGlowMin: 8,
    fruitGlowMax: 16,
    biteWave: null,
  },

  // Today's look turned up: more saturated colors, stronger glow, a neon tube along the body and
  // the eaten fruit's color running down it.
  neon: {
    background: "#05000c",
    gridDot: "rgba(157, 140, 255, 0.22)",
    gridDotSize: 2,
    border: "rgba(0, 255, 106, 0.6)",
    borderWidth: 2,
    body: "#00ff6a",
    segmentSize: 18,
    segmentRadius: 4,
    bodyCore: { color: "#f2fff7", width: 4 },
    head: "#eafff3",
    headGlowColor: "#00ff6a",
    // At most twice CLÁSICO's glow: 24 < 2 × 14, and the fruit's 28 < 2 × 16.
    headGlow: 24,
    crashed: "#ff1744",
    eye: "#05000c",
    eyeSize: 3,
    fruits: {
      apple: { body: "#ff1744", leaf: "#00ff6a", stem: "#9d8cff", shine: "#ffffff" },
      cherry: { body: "#ff0080", stem: "#00ff6a", shine: "#ffffff" },
      lemon: { body: "#fbff00", shine: "#ffffff" },
      orange: { body: "#ff6a00", leaf: "#00ff6a", shine: "#ffffff" },
      watermelon: { body: "#ff1744", rind: "#00ff6a", seed: "#05000c" },
      grape: { body: "#a51fff", stem: "#00ff6a", shine: "#ffffff" },
    },
    fruitGlowMin: 12,
    fruitGlowMax: 28,
    biteWave: { speed: 30, length: 4 },
  },

  // Amber phosphor: one hue, no glow, no gradients, square 16-unit segments and 4-unit strokes,
  // all on a 2-unit grid. The fruits differ by silhouette and by the brightness of their parts,
  // and a fruit's body is never darker than AMBER[3], so it shows without a halo.
  retro: {
    background: AMBER[0],
    gridDot: AMBER[1],
    gridDotSize: 4,
    border: AMBER[2],
    borderWidth: 4,
    body: AMBER[4],
    segmentSize: 16,
    segmentRadius: 0,
    bodyCore: null,
    head: AMBER[5],
    headGlowColor: AMBER[5],
    headGlow: 0,
    // The crashed head goes dark.
    crashed: AMBER[2],
    eye: AMBER[0],
    eyeSize: 4,
    fruits: {
      // The two round fruits: a bright apple with a stem, a mid orange with a bright leaf.
      apple: { body: AMBER[4], leaf: AMBER[3], stem: AMBER[2], shine: AMBER[5] },
      cherry: { body: AMBER[3], stem: AMBER[4], shine: AMBER[5] },
      lemon: { body: AMBER[5], shine: AMBER[3] },
      orange: { body: AMBER[3], leaf: AMBER[5], shine: AMBER[4] },
      watermelon: { body: AMBER[4], rind: AMBER[5], seed: AMBER[0] },
      grape: { body: AMBER[3], stem: AMBER[5], shine: AMBER[5] },
    },
    fruitGlowMin: 0,
    fruitGlowMax: 0,
    biteWave: null,
  },
};

const isSkin = (skin: string): skin is SerpentinaSkin => Object.hasOwn(PALETTES, skin);

/** The palette of a skin id; CLÁSICO if the game does not have it. */
export function paletteFor(skin: string): SerpentinaPalette {
  return isSkin(skin) ? PALETTES[skin] : PALETTES.clasico;
}
