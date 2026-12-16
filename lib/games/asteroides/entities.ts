/**
 * Asteroides entities, ported from references/started-games/02-asteroids/game.js (SPEC 05).
 * Speeds, radii, points and timings are the original values.
 */

/** Size of the play field in game units. CSS decides the visible size. */
export const WIDTH = 800;
export const HEIGHT = 600;

/** Seconds of triple shot granted by a power-up. */
export const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;

/** Arcade Vault palette: same values as the tokens in app/globals.css, which a canvas cannot read. */
export const COLORS = {
  ship: "#00f5ff", // --cyan
  asteroid: "#ff006e", // --magenta
  bullet: "#f5ff00", // --yellow
  powerUp: "#00ff88", // --green
  flame: "#ff8200",
} as const;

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

/**
 * Sets the line and fill color with a neon halo around it. Call it between save() and restore().
 * shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
 */
function neon(ctx: CanvasRenderingContext2D, color: string, blur: number) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * (ctx.canvas.width / WIDTH);
}

export class Bullet {
  x: number;
  y: number;
  readonly radius = 2;
  dead = false;
  private readonly vx: number;
  private readonly vy: number;
  private ttl = 1.1;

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

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    neon(ctx, COLORS.bullet, 8);
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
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

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    neon(ctx, COLORS.asteroid, 10);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [x, y] of this.verts) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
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

  draw(ctx: CanvasRenderingContext2D) {
    // Blinks during its last 2 seconds
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const r = this.radius * (0.85 + Math.sin(this.ttl / 0.15) * 0.15);
    ctx.save();
    ctx.translate(this.x, this.y);
    neon(ctx, COLORS.powerUp, 12);
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("3x", 0, 0);
    ctx.rotate(Math.PI / 4);
    ctx.lineWidth = 2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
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

  draw(ctx: CanvasRenderingContext2D) {
    if (this.dead) return;
    // Blinks while invincible
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    neon(ctx, COLORS.ship, 10);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";

    // Classic silhouette: triangle with a rear notch
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -9);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 9);
    ctx.closePath();
    ctx.stroke();

    // Flickering thruster flame
    if (this.thrusting && Math.random() > 0.35) {
      neon(ctx, COLORS.flame, 10);
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8, 4);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/** One spark of an explosion, in the color of what exploded. No halo: there can be dozens at once. */
export class Particle {
  dead = false;
  private x: number;
  private y: number;
  private readonly vx: number;
  private readonly vy: number;
  private readonly life = rand(0.4, 1.1);
  private ttl = this.life;
  private readonly color: string;

  constructor(x: number, y: number, color: string) {
    this.x = x;
    this.y = y;
    this.color = color;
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

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.ttl / this.life);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
    ctx.restore();
  }
}
