/**
 * CASCADA skins (SPEC 14): the only place with the game's colors. A skin only changes how the
 * canvas is drawn; the board, pieces, timings and scoring live in entities.ts and engine.ts and
 * never read a palette.
 */

import type { PieceType } from "@/lib/games/caida/entities";
import type { GameSkins } from "@/lib/games/types";

/** Skin id → name on screen, in the selector's order. */
export const CAIDA_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;

export type CaidaSkin = keyof typeof CAIDA_SKINS;

/** How the inside of a block is filled: whole, empty, or a mark on a 3×3 grid (engine.ts). */
export type BlockPattern = "solid" | "hollow" | "bar" | "pipe" | "plus" | "dot" | "diag" | "corners";

export interface PieceStyle {
  stroke: string;
  fill: string;
  pattern: BlockPattern;
}

/**
 * "tube": translucent fill and an outline centered on the block's edge, with an optional shine and
 * core (CLÁSICO, NEÓN). "pixel": opaque border inside the block and the pattern's mark (RETRO).
 */
export type BlockMode = "tube" | "pixel";

/** A 2-unit strip across the top of each block, like the original's shine. */
export interface Shine {
  color: string;
  alpha: number;
}

/** After a hard drop, a gradient over each column of the piece, from `from` to the piece's color. */
export interface DropTrail {
  /** Color at the top of the trail. */
  from: string;
  /** Opacity at the start; it fades to 0 in `time` seconds. */
  alpha: number;
  time: number;
}

/** Every completed line lights up and narrows to its center until it disappears. */
export interface LineFlash {
  color: string;
  alpha: number;
  time: number;
}

export interface CaidaPalette {
  background: string;
  /** By piece type (1–8). A missing piece does not compile. */
  pieces: Readonly<Record<PieceType, PieceStyle>>;
  blockMode: BlockMode;
  /** Opacity of the fill in "tube" mode. */
  blockFillAlpha: number;
  /** Outline (tube) or border (pixel) width, in game units. */
  blockBorder: number;
  /** A 1-unit line along the middle of the outline (a neon tube), or none. */
  blockCore: string | null;
  shine: Shine | null;
  /** shadowBlur of the falling and the next piece, in game units; 0 = no glow. */
  pieceGlow: number;
  ghostAlpha: number;
  /** null = the ghost is the piece itself at ghostAlpha; a style = that style for every ghost. */
  ghost: PieceStyle | null;
  grid: string;
  gridWidth: number;
  frame: string;
  frameWidth: number;
  /** true = a closed frame; false = only the side walls. */
  frameClosed: boolean;
  /** Opacity of the thin line outside the frame (a fake glow); 0 = none. */
  frameEchoAlpha: number;
  /** Panel labels (SIGUIENTE, LÍNEAS) and the lines count. */
  label: string;
  value: string;
  /** The box around the next piece. */
  box: string;
  boxWidth: number;
  dropTrail: DropTrail | null;
  lineFlash: LineFlash | null;
}

/**
 * Amber phosphor tones for RETRO, darkest to brightest: BLOQUE BUSTER's, plus SERPENTINA's #241900
 * for the grid. [2] is only for the ghost, darker than any piece's border.
 */
const AMBER = ["#0c0800", "#241900", "#3a2800", "#6e4b00", "#b87d00", "#ffb000", "#ffcc66"] as const;

/** CLÁSICO and NEÓN pieces are one color: outline and fill. */
const tube = (color: string): PieceStyle => ({ stroke: color, fill: color, pattern: "solid" });

export const PALETTES: Readonly<Record<CaidaSkin, CaidaPalette>> = {
  // Today's look (SPEC 07): the values of the former COLORS, GHOST_ALPHA, PALETTE, BLOCK_FILL_ALPHA
  // and GLOW_BLUR, and the strokes of engine.ts, unchanged.
  clasico: {
    background: "#000",
    pieces: {
      1: tube("#00f5ff"), // I: --cyan
      2: tube("#f5ff00"), // O: --yellow
      3: tube("#ff006e"), // T: --magenta
      4: tube("#00ff88"), // S: --green
      5: tube("#ff3b5c"), // Z: neon red
      6: tube("#4d7cff"), // J: neon blue
      7: tube("#ff8200"), // L: accent orange (Asteroides' flame)
      8: tube("#e6e9ff"), // Nut: --ink
    },
    blockMode: "tube",
    blockFillAlpha: 0.3,
    blockBorder: 2,
    blockCore: null,
    shine: { color: "#ffffff", alpha: 0.5 },
    pieceGlow: 14,
    ghostAlpha: 0.2,
    ghost: null,
    grid: "rgba(230, 233, 255, 0.05)", // --ink, faint
    gridWidth: 1,
    frame: "#ff006e", // --magenta (the game's catalog color)
    frameWidth: 2,
    frameClosed: true,
    frameEchoAlpha: 0.3,
    label: "#8a8fb5", // --ink-dim
    value: "#e6e9ff", // --ink
    box: "#4a4f70", // --ink-faint
    boxWidth: 1,
    dropTrail: null,
    lineFlash: null,
  },

  // Today's look turned up: more saturated colors, neon tubes with a white core, a stronger glow,
  // a cascade of light after each hard drop and a flash on every completed line.
  neon: {
    background: "#05000c",
    pieces: {
      1: tube("#00fbff"),
      2: tube("#fbff00"),
      3: tube("#ff0080"),
      4: tube("#00ff6a"),
      5: tube("#ff1744"),
      6: tube("#3366ff"),
      7: tube("#ff6a00"),
      8: tube("#e4dcff"),
    },
    blockMode: "tube",
    blockFillAlpha: 0.5,
    blockBorder: 3,
    blockCore: "rgba(255, 255, 255, 0.75)",
    shine: { color: "#ffffff", alpha: 0.35 },
    // At most twice CLÁSICO's glow: 24 < 2 × 14.
    pieceGlow: 24,
    ghostAlpha: 0.2,
    ghost: null,
    grid: "rgba(157, 140, 255, 0.12)",
    gridWidth: 1,
    frame: "#ff0080",
    frameWidth: 2,
    frameClosed: true,
    frameEchoAlpha: 0.55,
    label: "#9d8cff",
    value: "#ffffff",
    box: "#4b3d8f",
    boxWidth: 1,
    dropTrail: { from: "rgba(5, 0, 12, 0)", alpha: 0.5, time: 0.25 },
    lineFlash: { color: "#ffffff", alpha: 0.85, time: 0.25 },
  },

  // Amber phosphor: one hue, no glow, no gradients, no transparency, 4-unit borders on whole units.
  // Every piece has its own mark and its own border and fill brightness; the mirror pairs (S/Z,
  // J/L) change both. The ghost is an empty outline darker than any piece.
  retro: {
    background: AMBER[0],
    pieces: {
      1: { stroke: AMBER[6], fill: AMBER[4], pattern: "bar" }, // I
      2: { stroke: AMBER[6], fill: AMBER[5], pattern: "solid" }, // O
      3: { stroke: AMBER[5], fill: AMBER[6], pattern: "plus" }, // T
      4: { stroke: AMBER[5], fill: AMBER[4], pattern: "pipe" }, // S
      5: { stroke: AMBER[3], fill: AMBER[5], pattern: "diag" }, // Z
      6: { stroke: AMBER[4], fill: AMBER[6], pattern: "dot" }, // J
      7: { stroke: AMBER[6], fill: AMBER[4], pattern: "corners" }, // L
      8: { stroke: AMBER[6], fill: AMBER[0], pattern: "hollow" }, // Nut: a ring, like the piece
    },
    blockMode: "pixel",
    blockFillAlpha: 1,
    blockBorder: 4,
    blockCore: null,
    shine: null,
    pieceGlow: 0,
    ghostAlpha: 1,
    ghost: { stroke: AMBER[2], fill: AMBER[0], pattern: "hollow" },
    grid: AMBER[1],
    gridWidth: 2,
    frame: AMBER[4],
    frameWidth: 4,
    // The board is as tall as the canvas: a closed 4-unit frame would cover the top and bottom rows.
    frameClosed: false,
    frameEchoAlpha: 0,
    label: AMBER[4],
    value: AMBER[6],
    box: AMBER[3],
    boxWidth: 4,
    dropTrail: null,
    lineFlash: null,
  },
};

const isSkin = (skin: string): skin is CaidaSkin => Object.hasOwn(PALETTES, skin);

/** The palette of a skin id; CLÁSICO if the game does not have it. */
export function paletteFor(skin: string): CaidaPalette {
  return isSkin(skin) ? PALETTES[skin] : PALETTES.clasico;
}
