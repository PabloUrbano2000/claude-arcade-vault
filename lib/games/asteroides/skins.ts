/**
 * ASTEROIDES skins (SPEC 13): the only place with the game's colors. A skin only changes how the
 * canvas is drawn; sizes, speeds, collisions and scoring live in entities.ts and engine.ts and
 * never read a palette.
 */

import type { GameSkins } from "@/lib/games/types";

/** Skin id → name on screen, in the selector's order. */
export const ASTEROIDES_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;

export type AsteroidesSkin = keyof typeof ASTEROIDES_SKINS;

/** What exploded: it gives the color of the sparks and of the shockwave. */
export type SparkSource = "ship" | "asteroid";

/** A bullet's tail: its last `time` seconds of flight, from `head` (next to the bullet) to `tail`. */
export interface BulletTrail {
  head: string;
  tail: string;
  time: number;
  /** In game units. */
  width: number;
}

/** A ring that grows and fades where something explodes. */
export interface ShockwaveStyle {
  /** Seconds the ring lasts. */
  time: number;
  /** Radius at the start and at the end, as a fraction of the radius of what exploded. */
  from: number;
  to: number;
  /** Opacity at the start; it fades to 0. */
  alpha: number;
  /** In game units. */
  width: number;
}

export interface AsteroidesPalette {
  background: string;
  /** Outline width of the ship, its flame and the asteroids, in game units. */
  lineWidth: number;
  lineJoin: CanvasLineJoin;
  /** Drawing grid in game units; 0 = exact positions. Physics is never rounded. */
  pixelSnap: number;
  ship: string;
  /** The hull filled under its outline, or hollow. */
  shipFill: string | null;
  /** shadowBlur in game units; 0 = no glow. */
  shipGlow: number;
  /** A thin line along the middle of the outline (a neon tube), or none. */
  shipCore: string | null;
  flame: string;
  flameGlow: number;
  /** A shorter inner flame, without glow, or none. */
  flameCore: string | null;
  asteroid: string;
  asteroidGlow: number;
  asteroidCore: string | null;
  bullet: string;
  bulletGlow: number;
  /** A circle or a square, both inside the bullet's collision radius. */
  bulletShape: "circle" | "square";
  bulletTrail: BulletTrail | null;
  powerUp: string;
  powerUpGlow: number;
  powerUpLineWidth: number;
  /**
   * Tones of the sparks by what exploded. One tone: the spark fades out with opacity. Several: it
   * steps down the list over its life, always opaque.
   */
  sparks: Readonly<Record<SparkSource, readonly string[]>>;
  /** A short streak along its motion, or a square pixel. */
  sparkShape: "streak" | "pixel";
  /** Width of the streak, or side of the pixel, in game units. */
  sparkSize: number;
  shockwave: ShockwaveStyle | null;
}

/** Amber phosphor tones for RETRO, darkest to brightest. They are BLOQUE BUSTER's. */
const AMBER = ["#0c0800", "#3a2800", "#6e4b00", "#b87d00", "#ffb000", "#ffcc66"] as const;

export const PALETTES: Readonly<Record<AsteroidesSkin, AsteroidesPalette>> = {
  // Today's look (SPEC 05): the values of the former COLORS and of the glows and widths written in
  // each draw(), unchanged.
  clasico: {
    background: "#000",
    lineWidth: 1.5,
    lineJoin: "round",
    pixelSnap: 0,
    ship: "#00f5ff", // --cyan
    shipFill: null,
    shipGlow: 10,
    shipCore: null,
    flame: "#ff8200", // accent orange
    flameGlow: 10,
    flameCore: null,
    asteroid: "#ff006e", // --magenta
    asteroidGlow: 10,
    asteroidCore: null,
    bullet: "#f5ff00", // --yellow
    bulletGlow: 8,
    bulletShape: "circle",
    bulletTrail: null,
    powerUp: "#00ff88", // --green
    powerUpGlow: 12,
    powerUpLineWidth: 2,
    // The color of what exploded, as before skins.
    sparks: { ship: ["#00f5ff"], asteroid: ["#ff006e"] },
    sparkShape: "streak",
    sparkSize: 1.5,
    shockwave: null,
  },

  // Today's look turned up: more saturated colors, stronger glow, neon tubes, tracer bullets and a
  // shockwave on every explosion.
  neon: {
    background: "#05000c",
    lineWidth: 2.25,
    lineJoin: "round",
    pixelSnap: 0,
    ship: "#00fbff",
    shipFill: null,
    // At most twice CLÁSICO's glow: ship 18, flame 16, asteroids 14 (< 2 × 10), bullets 14
    // (< 2 × 8) and power-up 20 (< 2 × 12). Asteroids go up the least: there can be 30 at once.
    shipGlow: 18,
    shipCore: "#e8ffff",
    flame: "#ff6a00",
    flameGlow: 16,
    flameCore: "#fff3b0",
    asteroid: "#ff0080",
    asteroidGlow: 14,
    asteroidCore: "rgba(255, 255, 255, 0.7)",
    bullet: "#fbff00",
    bulletGlow: 14,
    bulletShape: "circle",
    bulletTrail: { head: "rgba(251, 255, 0, 0.75)", tail: "rgba(251, 255, 0, 0)", time: 0.05, width: 2 },
    powerUp: "#00ff6a",
    powerUpGlow: 20,
    powerUpLineWidth: 2.5,
    sparks: { ship: ["#00fbff"], asteroid: ["#ff0080"] },
    sparkShape: "streak",
    sparkSize: 2,
    shockwave: { time: 0.3, from: 0.4, to: 1.5, alpha: 0.8, width: 2 },
  },

  // Amber phosphor: one hue, no glow, no gradients, 3-unit strokes with bevelled corners on a
  // 2-unit grid. The ship is the only filled outline; asteroids stay darker than the ship, the
  // bullets and the power-up, as magenta is darker than cyan, yellow and green in CLÁSICO.
  retro: {
    background: AMBER[0],
    lineWidth: 3,
    lineJoin: "bevel",
    pixelSnap: 2,
    ship: AMBER[5],
    shipFill: AMBER[2],
    shipGlow: 0,
    shipCore: null,
    flame: AMBER[4],
    flameGlow: 0,
    flameCore: null,
    asteroid: AMBER[3],
    asteroidGlow: 0,
    asteroidCore: null,
    bullet: AMBER[5],
    bulletGlow: 0,
    bulletShape: "square",
    bulletTrail: null,
    powerUp: AMBER[5],
    powerUpGlow: 0,
    powerUpLineWidth: 3,
    // A phosphor dims in steps: each spark goes down three tones, starting at what exploded.
    sparks: { ship: [AMBER[5], AMBER[4], AMBER[3]], asteroid: [AMBER[3], AMBER[2], AMBER[1]] },
    sparkShape: "pixel",
    sparkSize: 4,
    shockwave: null,
  },
};

const isSkin = (skin: string): skin is AsteroidesSkin => Object.hasOwn(PALETTES, skin);

/** The palette of a skin id; CLÁSICO if the game does not have it. */
export function paletteFor(skin: string): AsteroidesPalette {
  return isSkin(skin) ? PALETTES[skin] : PALETTES.clasico;
}
