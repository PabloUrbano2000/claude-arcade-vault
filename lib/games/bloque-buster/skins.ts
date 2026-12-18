/**
 * BLOQUE BUSTER skins (SPEC 11): the only place with the game's colors. A skin only changes how
 * the canvas is drawn; sizes, physics and scoring live in entities.ts and engine.ts and never
 * read a palette.
 */

import type { BlockColor } from "@/lib/games/bloque-buster/levels";
import type { GameSkins } from "@/lib/games/types";

/** Skin id → name on screen, in the selector's order. */
export const BLOQUE_BUSTER_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;

export type BloqueBusterSkin = keyof typeof BLOQUE_BUSTER_SKINS;

/** How the inside of a brick is filled: whole, or in 4-unit stripes or checks (RETRO). */
export type BrickPattern = "solid" | "hstripes" | "vstripes" | "dots";

export interface BrickStyle {
  stroke: string;
  fill: string;
  pattern: BrickPattern;
}

/** Ghost positions of the ball over the last `time` seconds, shrinking and fading. */
export interface BallTrail {
  color: string;
  /** Opacity of the newest ghost. */
  alpha: number;
  time: number;
}

export interface BloqueBusterPalette {
  background: string;
  /** By the level's color key (levels.ts). */
  bricks: Readonly<Record<BlockColor, BrickStyle>>;
  brickFillAlpha: number;
  /** Border width in game units, drawn inside the brick. */
  brickBorder: number;
  /** A 1-unit line along the middle of the border (a neon tube), or none. */
  brickCore: string | null;
  paddle: string;
  /** shadowBlur in game units; 0 = no glow. */
  paddleGlow: number;
  /** Extra glow right after the ball bounces on the paddle, fading in PADDLE_HIT_TIME. */
  paddleHitGlow: number;
  /** A 2-unit strip along the middle of the paddle, without glow, or none. */
  paddleCore: string | null;
  ball: string;
  ballGlowColor: string;
  ballGlow: number;
  ballShape: "circle" | "square";
  ballTrail: BallTrail | null;
  /** Drawing grid in game units; 0 = exact positions. Physics is never rounded. */
  pixelSnap: number;
}

/** Amber phosphor levels for RETRO, darkest to brightest. */
const AMBER = ["#0c0800", "#3a2800", "#6e4b00", "#b87d00", "#ffb000", "#ffcc66"] as const;

export const PALETTES: Readonly<Record<BloqueBusterSkin, BloqueBusterPalette>> = {
  // Today's look (SPEC 08): the values of the former COLORS and glow constants, unchanged.
  clasico: {
    background: "#000",
    bricks: {
      red: { stroke: "#ff3b5c", fill: "#ff3b5c", pattern: "solid" }, // neon red (CASCADA)
      yellow: { stroke: "#f5ff00", fill: "#f5ff00", pattern: "solid" }, // --yellow
      cyan: { stroke: "#00f5ff", fill: "#00f5ff", pattern: "solid" }, // --cyan
      magenta: { stroke: "#ff006e", fill: "#ff006e", pattern: "solid" }, // --magenta
      hotpink: { stroke: "#ff8200", fill: "#ff8200", pattern: "solid" }, // accent orange (Asteroides' flame)
      green: { stroke: "#00ff88", fill: "#00ff88", pattern: "solid" }, // --green
      gray: { stroke: "#8a8fb5", fill: "#8a8fb5", pattern: "solid" }, // --ink-dim
    },
    brickFillAlpha: 0.25,
    brickBorder: 2,
    brickCore: null,
    paddle: "#00f5ff", // --cyan (the game's catalog color)
    paddleGlow: 18,
    paddleHitGlow: 0,
    paddleCore: null,
    ball: "#e6e9ff", // --ink
    ballGlowColor: "#e6e9ff",
    ballGlow: 14,
    ballShape: "circle",
    ballTrail: null,
    pixelSnap: 0,
  },

  // Today's look turned up: more saturated colors, neon tubes, stronger glow, a trail and a hit flash.
  neon: {
    background: "#05000c",
    bricks: {
      red: { stroke: "#ff1744", fill: "#ff1744", pattern: "solid" },
      yellow: { stroke: "#fbff00", fill: "#fbff00", pattern: "solid" },
      cyan: { stroke: "#00fbff", fill: "#00fbff", pattern: "solid" },
      magenta: { stroke: "#ff0080", fill: "#ff0080", pattern: "solid" },
      hotpink: { stroke: "#ff6a00", fill: "#ff6a00", pattern: "solid" },
      green: { stroke: "#00ff6a", fill: "#00ff6a", pattern: "solid" },
      gray: { stroke: "#9d8cff", fill: "#9d8cff", pattern: "solid" },
    },
    brickFillAlpha: 0.38,
    brickBorder: 3,
    brickCore: "rgba(255,255,255,0.7)",
    paddle: "#00fbff",
    // At most twice CLÁSICO's glow: 26 + 10 = 36 = 2 × 18.
    paddleGlow: 26,
    paddleHitGlow: 10,
    paddleCore: "#e8ffff",
    ball: "#ffffff",
    ballGlowColor: "#ff2bd6",
    ballGlow: 22,
    ballShape: "circle",
    ballTrail: { color: "#ff2bd6", alpha: 0.45, time: 0.1 },
    pixelSnap: 0,
  },

  // Amber phosphor: one hue in 5 levels, no glow, no gradients, 4-unit strokes on a 2-unit grid.
  // The 7 brick kinds differ by border brightness, fill brightness and pattern.
  retro: {
    background: AMBER[0],
    bricks: {
      red: { stroke: AMBER[4], fill: AMBER[2], pattern: "solid" },
      yellow: { stroke: AMBER[5], fill: AMBER[1], pattern: "solid" },
      cyan: { stroke: AMBER[4], fill: AMBER[3], pattern: "hstripes" },
      magenta: { stroke: AMBER[3], fill: AMBER[2], pattern: "dots" },
      hotpink: { stroke: AMBER[5], fill: AMBER[4], pattern: "dots" },
      green: { stroke: AMBER[4], fill: AMBER[3], pattern: "vstripes" },
      gray: { stroke: AMBER[2], fill: AMBER[1], pattern: "solid" },
    },
    brickFillAlpha: 1,
    brickBorder: 4,
    brickCore: null,
    paddle: AMBER[5],
    paddleGlow: 0,
    paddleHitGlow: 0,
    paddleCore: null,
    ball: AMBER[5],
    ballGlowColor: AMBER[5],
    ballGlow: 0,
    ballShape: "square",
    ballTrail: null,
    pixelSnap: 2,
  },
};

const isSkin = (skin: string): skin is BloqueBusterSkin => Object.hasOwn(PALETTES, skin);

/** The palette of a skin id; CLÁSICO if the game does not have it. */
export function paletteFor(skin: string): BloqueBusterPalette {
  return isSkin(skin) ? PALETTES[skin] : PALETTES.clasico;
}
