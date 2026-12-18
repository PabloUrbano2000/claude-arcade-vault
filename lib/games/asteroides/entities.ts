/**
 * Asteroides entities, ported from references/started-games/02-asteroids/game.js (SPEC 05).
 * Speeds, radii, points and timings are the original values. Colors and visual effects come
 * from the active skin's palette (skins.ts, SPEC 13), which only drawing reads.
 */

import type { AsteroidesPalette, SparkSource } from "@/lib/games/asteroides/skins";

/** Size of the play field in game units. CSS decides the visible size. */
export const WIDTH = 800;
export const HEIGHT = 600;

/** Seconds of triple shot granted by a power-up. */
export const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;
/** Seconds a bullet flies before it fades. */
const BULLET_TTL = 1.1;

export type AsteroidSize = 1 | 2 | 3;

const RADII: Record<AsteroidSize, number> = { 1: 16, 2: 30, 3: 50 };
const SPEEDS: Record<AsteroidSize, number> = { 1: 85, 2: 55, 3: 32 };
export const POINTS: Record<AsteroidSize, number> = { 1: 100, 2: 50, 3: 20 };

export interface ShipInput {
  left: boolean;
  right: boolean;
  thrust: boolean;
}

interface Point {
  x: number;
  y: number;
}

/** The field is a torus: whatever leaves one edge comes back on the opposite one. */
const wrap = (v: number, max: number) => ((v % max) + max) % max;
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));

// ── Drawing (SPEC 13): shapes shared by every skin; colors and effects come from the palette ──

/** Ship silhouette in its own space, nose towards +x: a triangle with a rear notch. */
const SHIP_HULL = [
  [20, 0],
  [-12, -9],
  [-7, 0],
  [-12, 9],
] as const;
/** The thruster flame is a V from the ship's tail: its base x and half width. */
const FLAME_BASE = -8;
const FLAME_HALF = 4;
/** A spark's streak covers this many seconds of its motion. */
const SPARK_TAIL = 0.05;
/** Width of the light line along a neon tube (palette.shipCore, asteroidCore and flameCore). */
const TUBE_CORE_WIDTH = 1;
/** The inner flame (palette.flameCore): its length as a fraction of the flame's, and its half width. */
const FLAME_CORE_LENGTH = 0.55;
const FLAME_CORE_HALF = 2;

/**
 * Sets the line and fill color with a neon halo around it (none with blur 0). Call it between
 * save() and restore(). shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
 */
function neon(ctx: CanvasRenderingContext2D, color: string, blur: number) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * (ctx.canvas.width / WIDTH);
}

/** Rounds to the drawing grid (palette.pixelSnap); a grid of 0 keeps the exact value. Never used by physics. */
const snap = (v: number, grid: number) => (grid > 0 ? Math.round(v / grid) * grid : v);

/** Maps a point of an entity's own space (centered on it, not turned) to where it is drawn. */
type Pen = (x: number, y: number) => [number, number];

/**
 * Puts an entity's own space at (x, y), turned by `angle`. Call it right after save(). Without a
 * grid the canvas transform does it, as before skins, so CLÁSICO draws the very same pixels. With
 * one (RETRO), every point is turned and rounded to the grid by hand, so the corners land on it.
 */
function place(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, grid: number): Pen {
  if (grid <= 0) {
    ctx.translate(x, y);
    ctx.rotate(angle);
    return (px, py) => [px, py];
  }
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return (px, py) => [snap(x + px * cos - py * sin, grid), snap(y + px * sin + py * cos, grid)];
}

/** Strokes the current path again with a thin light line and no glow: the core of a neon tube. */
function tubeCore(ctx: CanvasRenderingContext2D, color: string) {
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = TUBE_CORE_WIDTH;
  ctx.stroke();
}

/**
 * Draws the ship at (x, y), turned by `angle`. `flame` is the flame's length, or null with the
 * thruster off. Ship.draw() and the start-screen preview both use it.
 */
export function drawShip(
  ctx: CanvasRenderingContext2D,
  palette: AsteroidesPalette,
  x: number,
  y: number,
  angle: number,
  flame: number | null,
) {
  ctx.save();
  const pen = place(ctx, x, y, angle, palette.pixelSnap);
  neon(ctx, palette.ship, palette.shipGlow);
  ctx.lineWidth = palette.lineWidth;
  ctx.lineJoin = palette.lineJoin;

  ctx.beginPath();
  SHIP_HULL.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(...pen(px, py)) : ctx.lineTo(...pen(px, py))));
  ctx.closePath();
  if (palette.shipFill) {
    // RETRO: the only filled outline, so the ship never looks like a small rock.
    ctx.fillStyle = palette.shipFill;
    ctx.fill();
  }
  ctx.stroke();
  if (palette.shipCore) tubeCore(ctx, palette.shipCore);

  if (flame !== null) {
    neon(ctx, palette.flame, palette.flameGlow);
    ctx.lineWidth = palette.lineWidth;
    ctx.beginPath();
    ctx.moveTo(...pen(FLAME_BASE, -FLAME_HALF));
    ctx.lineTo(...pen(FLAME_BASE - flame, 0));
    ctx.lineTo(...pen(FLAME_BASE, FLAME_HALF));
    ctx.stroke();
    if (palette.flameCore) {
      // A hot inner flame: shorter and narrower, without glow.
      ctx.shadowBlur = 0;
      ctx.strokeStyle = palette.flameCore;
      ctx.lineWidth = TUBE_CORE_WIDTH;
      ctx.beginPath();
      ctx.moveTo(...pen(FLAME_BASE, -FLAME_CORE_HALF));
      ctx.lineTo(...pen(FLAME_BASE - flame * FLAME_CORE_LENGTH, 0));
      ctx.lineTo(...pen(FLAME_BASE, FLAME_CORE_HALF));
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** Draws an asteroid outline at (x, y), turned by `rot`. Asteroid.draw() and the preview both use it. */
export function drawAsteroid(
  ctx: CanvasRenderingContext2D,
  palette: AsteroidesPalette,
  x: number,
  y: number,
  rot: number,
  verts: readonly (readonly [number, number])[],
) {
  ctx.save();
  const pen = place(ctx, x, y, rot, palette.pixelSnap);
  neon(ctx, palette.asteroid, palette.asteroidGlow);
  ctx.lineWidth = palette.lineWidth;
  ctx.lineJoin = palette.lineJoin;
  ctx.beginPath();
  for (const [vx, vy] of verts) ctx.lineTo(...pen(vx, vy));
  ctx.closePath();
  ctx.stroke();
  if (palette.asteroidCore) tubeCore(ctx, palette.asteroidCore);
  ctx.restore();
}

/** Draws the power-up: "3x" inside a diamond of half side `r`. PowerUp.draw() and the preview both use it. */
export function drawPowerUp(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette, x: number, y: number, r: number) {
  ctx.save();
  neon(ctx, palette.powerUp, palette.powerUpGlow);
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = palette.powerUpLineWidth;
  const grid = palette.pixelSnap;
  if (grid > 0) {
    // RETRO: the diamond's corners on the grid, so its beat steps from one size to the next.
    const cx = snap(x, grid);
    const cy = snap(y, grid);
    const d = snap(r * Math.SQRT2, grid);
    ctx.fillText("3x", cx, cy);
    ctx.beginPath();
    ctx.moveTo(cx, cy - d);
    ctx.lineTo(cx + d, cy);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - d, cy);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.translate(x, y);
    ctx.fillText("3x", 0, 0);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

/**
 * Draws one spark of an explosion of `source`, moving at (vx, vy). `fade` goes from 1 (new) to 0
 * (gone). Particle.draw() and the preview both use it. No halo: there can be dozens at once.
 */
export function drawSpark(
  ctx: CanvasRenderingContext2D,
  palette: AsteroidesPalette,
  source: SparkSource,
  x: number,
  y: number,
  vx: number,
  vy: number,
  fade: number,
) {
  const tones = palette.sparks[source];
  const left = Math.max(0, fade);
  ctx.save();
  let tone: string;
  if (tones.length === 1) {
    // One tone: it fades out with opacity.
    tone = tones[0];
    ctx.globalAlpha = left;
  } else {
    // Several (RETRO): a phosphor dims in steps, always opaque.
    tone = tones[Math.min(tones.length - 1, Math.floor((1 - left) * tones.length))];
  }
  if (palette.sparkShape === "pixel") {
    const side = palette.sparkSize;
    const grid = palette.pixelSnap;
    ctx.fillStyle = tone;
    ctx.fillRect(snap(x, grid) - side / 2, snap(y, grid) - side / 2, side, side);
  } else {
    ctx.strokeStyle = tone;
    ctx.lineWidth = palette.sparkSize;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - vx * SPARK_TAIL, y - vy * SPARK_TAIL);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the ring of an explosion of `source` with `radius`, at `t` of its life (0 to 1): it grows,
 * slowing down, and fades out. Nothing without palette.shockwave. No halo.
 */
export function drawShockwave(
  ctx: CanvasRenderingContext2D,
  palette: AsteroidesPalette,
  source: SparkSource,
  x: number,
  y: number,
  radius: number,
  t: number,
) {
  const style = palette.shockwave;
  if (!style || t >= 1) return;
  const grown = 1 - (1 - t) * (1 - t);
  ctx.save();
  ctx.globalAlpha = style.alpha * (1 - t);
  ctx.strokeStyle = source === "ship" ? palette.ship : palette.asteroid;
  ctx.lineWidth = style.width;
  ctx.beginPath();
  ctx.arc(x, y, radius * (style.from + (style.to - style.from) * grown), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ── Entities ──────────────────────────────────────────────────────────────────

export class Bullet {
  x: number;
  y: number;
  readonly radius = 2;
  dead = false;
  private readonly vx: number;
  private readonly vy: number;
  private ttl = BULLET_TTL;

  constructor(x: number, y: number, angle: number) {
    const SPEED = 520;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, WIDTH);
    this.y = wrap(this.y + this.vy * dt, HEIGHT);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
    const trail = palette.bulletTrail;
    if (trail) {
      // A bullet flies straight, so its last seconds of flight follow from its speed and its age.
      // A fresh bullet's tail is shorter and never reaches back into the ship. No glow.
      const back = Math.min(BULLET_TTL - this.ttl, trail.time);
      if (back > 0) {
        const tailX = this.x - this.vx * back;
        const tailY = this.y - this.vy * back;
        const gradient = ctx.createLinearGradient(this.x, this.y, tailX, tailY);
        gradient.addColorStop(0, trail.head);
        gradient.addColorStop(1, trail.tail);
        ctx.save();
        ctx.strokeStyle = gradient;
        ctx.lineWidth = trail.width;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.save();
    neon(ctx, palette.bullet, palette.bulletGlow);
    if (palette.bulletShape === "square") {
      // RETRO: a 4×4 square on the grid, inside the collision radius.
      const grid = palette.pixelSnap;
      const side = this.radius * 2;
      ctx.fillRect(snap(this.x, grid) - this.radius, snap(this.y, grid) - this.radius, side, side);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class Asteroid {
  x: number;
  y: number;
  readonly size: AsteroidSize;
  readonly radius: number;
  dead = false;
  private readonly vx: number;
  private readonly vy: number;
  private readonly rotSpeed = rand(-1.2, 1.2);
  private rot = rand(0, Math.PI * 2);
  private readonly verts: [number, number][] = [];

  constructor(x: number, y: number, size: AsteroidSize = 3) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    // Irregular polygon
    const n = randInt(8, 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, WIDTH);
    this.y = wrap(this.y + this.vy * dt, HEIGHT);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size === 1) return [];
    const size = this.size === 3 ? 2 : 1;
    return [new Asteroid(this.x, this.y, size), new Asteroid(this.x, this.y, size)];
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
    drawAsteroid(ctx, palette, this.x, this.y, this.rot, this.verts);
  }
}

export class PowerUp {
  x: number;
  y: number;
  readonly radius = 12;
  dead = false;
  private readonly vx: number;
  private readonly vy: number;
  private ttl = POWERUP_TTL;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(20, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, WIDTH);
    this.y = wrap(this.y + this.vy * dt, HEIGHT);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
    // Blinks during its last 2 seconds
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const r = this.radius * (0.85 + Math.sin(this.ttl / 0.15) * 0.15);
    drawPowerUp(ctx, palette, this.x, this.y, r);
  }
}

export class Ship {
  x = WIDTH / 2;
  y = HEIGHT / 2;
  readonly radius = 12;
  dead = false;
  /** Seconds of invincibility left. */
  invincible = 3;
  /** Seconds of triple shot left. Survives deaths and level changes, like the original. */
  tripleShot = 0;
  private angle = -Math.PI / 2;
  private vx = 0;
  private vy = 0;
  private thrusting = false;
  private shootCooldown = 0;

  /** Back to the center, still and invincible. */
  reset() {
    this.x = WIDTH / 2;
    this.y = HEIGHT / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.dead = false;
  }

  update(dt: number, input: ShipInput) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot > 0) this.tripleShot -= dt;

    const ROT = 3.5; // rad/s
    const THRUST = 260; // units/s²
    const DRAG = 0.987; // per frame at 60 Hz

    if (input.left) this.angle -= ROT * dt;
    if (input.right) this.angle += ROT * dt;

    this.thrusting = input.thrust;
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    // The original applies DRAG once per frame, which brakes harder on 120 Hz screens.
    const drag = Math.pow(DRAG, dt * 60);
    this.vx *= drag;
    this.vy *= drag;
    this.x = wrap(this.x + this.vx * dt, WIDTH);
    this.y = wrap(this.y + this.vy * dt, HEIGHT);
  }

  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const x = this.x + Math.cos(this.angle) * NOSE;
    const y = this.y + Math.sin(this.angle) * NOSE;
    const spread = this.tripleShot > 0 ? [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD] : [0];
    return spread.map((offset) => new Bullet(x, y, this.angle + offset));
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
    if (this.dead) return;
    // Blinks while invincible
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;
    // Flickering thruster flame. The same random draws as before skins, in the same order and in
    // every skin, so a skin never changes the run's random sequence.
    const flame = this.thrusting && Math.random() > 0.35 ? rand(6, 14) : null;
    drawShip(ctx, palette, this.x, this.y, this.angle, flame);
  }
}

/** One spark of an explosion, in the tones of what exploded. No halo: there can be dozens at once. */
export class Particle {
  dead = false;
  private x: number;
  private y: number;
  private readonly vx: number;
  private readonly vy: number;
  private readonly life = rand(0.4, 1.1);
  private ttl = this.life;
  private readonly source: SparkSource;

  constructor(x: number, y: number, source: SparkSource) {
    this.x = x;
    this.y = y;
    this.source = source;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
    drawSpark(ctx, palette, this.source, this.x, this.y, this.vx, this.vy, this.ttl / this.life);
  }
}

/**
 * The ring of an explosion (palette.shockwave, NEÓN). Drawing only: no rule of the game reads it,
 * and it draws no random numbers.
 */
export class Shockwave {
  private elapsed = 0;
  private readonly x: number;
  private readonly y: number;
  private readonly radius: number;
  private readonly source: SparkSource;
  private readonly time: number;

  constructor(x: number, y: number, radius: number, source: SparkSource, time: number) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.source = source;
    this.time = time;
  }

  get done() {
    return this.elapsed >= this.time;
  }

  update(dt: number) {
    this.elapsed += dt;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidesPalette) {
    drawShockwave(ctx, palette, this.source, this.x, this.y, this.radius, this.elapsed / this.time);
  }
}
