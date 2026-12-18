/**
 * Start-screen preview (SPEC 13): a frozen moment of a run, drawn with the active skin around the
 * start screen's text, so the player sees every entity in the skin they choose.
 *
 * Fixed: it never draws a random number (asteroids, power-ups and sparks do when created, so they
 * are drawn here from fixed data), and the run's asteroids, drops and flame are the same as without it.
 */

import { Bullet, drawAsteroid, drawPowerUp, drawShip, drawShockwave, drawSpark } from "@/lib/games/asteroides/entities";
import type { AsteroidesPalette } from "@/lib/games/asteroides/skins";

/** Radius factors of the fixed rock outlines, like the 0.6–1 of a real asteroid. */
const OUTLINES = [
  [1, 0.78, 0.93, 0.66, 0.96, 0.8, 0.7, 0.98, 0.74, 0.88],
  [0.92, 0.7, 1, 0.84, 0.64, 0.95, 0.78, 0.9, 0.68],
  [1, 0.86, 0.66, 0.9, 0.97, 0.72, 0.8, 0.94, 0.62, 0.85, 0.76],
] as const;

/** An irregular polygon of `radius` with one of the fixed outlines. */
function outline(radius: number, shape: number): [number, number][] {
  const factors = OUTLINES[shape];
  return factors.map((f, i) => {
    const a = (i / factors.length) * Math.PI * 2;
    return [Math.cos(a) * radius * f, Math.sin(a) * radius * f];
  });
}

/**
 * Rocks: a large one cut by the top-left corner, a medium one top right, two small ones on the side
 * margins and, on the bottom row, a small and a medium one past the explosion.
 */
const ROCKS = [
  { x: 58, y: 46, rot: 0.3, verts: outline(50, 0) },
  { x: 740, y: 48, rot: 1.1, verts: outline(30, 1) },
  { x: 66, y: 318, rot: 2.1, verts: outline(16, 2) },
  { x: 736, y: 262, rot: 0.7, verts: outline(16, 0) },
  { x: 576, y: 558, rot: 0.4, verts: outline(16, 1) },
  { x: 684, y: 562, rot: 2.6, verts: outline(30, 2) },
];

/** Bottom row, under «PULSA PARA EMPEZAR» (y 528–600 at 375 px): the ship firing to the right. */
const ROW_Y = 564;
const SHIP = { x: 140, y: ROW_Y, angle: 0, flame: 10 };
/** The ship's nose, where its bullets start (Ship.tryShoot). */
const NOSE_X = SHIP.x + 21;
/** Seconds each bullet has flown. */
const BULLET_AGES = [0.13, 0.27];

/**
 * A small rock that has just blown up, its sparks still flying, its ring (NEÓN) at `ring` of its
 * life, and the power-up it dropped.
 */
const BLAST = { x: 392, y: 558, radius: 16, ring: 0.45 };
const SPARKS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + 0.2;
  const d = 9 + (i % 3) * 7;
  const speed = 70 + (i % 4) * 20;
  return {
    x: BLAST.x + Math.cos(a) * d,
    y: BLAST.y + Math.sin(a) * d,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    fade: 0.35 + (i % 3) * 0.25,
  };
});
const POWER_UP = { x: 480, y: 566, r: 12 };

/** Draws the preview over the background, which the engine has already painted. */
export function drawPreview(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
  for (const s of SPARKS) drawSpark(ctx, palette, "asteroid", s.x, s.y, s.vx, s.vy, s.fade);
  drawShockwave(ctx, palette, "asteroid", BLAST.x, BLAST.y, BLAST.radius, BLAST.ring);
  for (const r of ROCKS) drawAsteroid(ctx, palette, r.x, r.y, r.rot, r.verts);
  drawPowerUp(ctx, palette, POWER_UP.x, POWER_UP.y, POWER_UP.r);
  for (const age of BULLET_AGES) {
    // A bullet is created without random numbers; flying it for `age` seconds puts it on the row.
    const bullet = new Bullet(NOSE_X, ROW_Y, SHIP.angle);
    bullet.update(age);
    bullet.draw(ctx, palette);
  }
  drawShip(ctx, palette, SHIP.x, SHIP.y, SHIP.angle, SHIP.flame);
}
