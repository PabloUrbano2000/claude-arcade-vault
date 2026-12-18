/**
 * BLOQUE BUSTER entities, ported from references/started-games/04-arkanoid/game.js (SPEC 08).
 * Sizes, speeds, points and timings are the original values. Colors and visual effects come
 * from the active skin's palette (skins.ts, SPEC 11), which only drawing reads.
 */

import type { BlockColor } from "@/lib/games/bloque-buster/levels";
import type { BloqueBusterPalette, BrickPattern, BrickStyle } from "@/lib/games/bloque-buster/skins";

/** Size of the play field in game units, the same as the original canvas. */
export const WIDTH = 800;
export const HEIGHT = 600;

export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
/** Units per second while ← or → is held. */
export const PADDLE_SPEED = 400;
/** The paddle catches the ball if its bottom edge is up to this far below the paddle's top. */
export const PADDLE_CATCH_DEPTH = PADDLE_H + 8;

export const BALL_SIZE = 16;
/** Units per second, multiplied by the level speed. */
export const BASE_BALL_VX = 200;
export const BASE_BALL_VY = -300;

export const BLOCK_COLS = 10;
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_ORIGIN_X = (WIDTH - BLOCK_COLS * BLOCK_W) / 2;
export const BLOCKS_ORIGIN_Y = 80;

export const POINTS_PER_BLOCK = 10;
export const LIVES = 3;

/** Seconds (the original's 150 ms), drawn in 4 steps. */
export const EXPLOSION_DURATION = 0.15;
const EXPLOSION_STEPS = 4;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Axis-aligned overlap, as collideAABB() in the original. */
export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// ── Drawing (SPEC 11): sizes shared by every skin; colors and effects come from the palette ──

/** Blocks: gap to the cell edge on each side (2 units in all). */
const BLOCK_INSET = 1;
/** Explosions grow up to this much and fade to this opacity over their 4 steps. */
const EXPLOSION_GROWTH = 0.3;
const EXPLOSION_MIN_ALPHA = 0.25;
/** Width of the neon-tube line along the middle of a block's border (palette.brickCore). */
const BRICK_CORE_WIDTH = 1;
/** Side of the cells of the block patterns (RETRO). */
const PATTERN_CELL = 4;
/** Seconds the extra paddle glow takes to fade after a hit (palette.paddleHitGlow). */
export const PADDLE_HIT_TIME = 0.18;
/** Height of the light strip along the paddle (palette.paddleCore), and its gap to the ends. */
const PADDLE_CORE_H = 2;
const PADDLE_CORE_INSET = 3;
/** The oldest ghost of the ball's trail is this fraction of the ball's size. */
const TRAIL_MIN_SCALE = 0.35;

/** Rounds to the drawing grid (palette.pixelSnap); a grid of 0 keeps the exact value. Never used by physics. */
const snap = (v: number, grid: number) => (grid > 0 ? Math.round(v / grid) * grid : v);

/**
 * Sets the fill color with a halo around it (none with blur 0). Call it between save() and
 * restore(). shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
 * Only the paddle and the ball glow: blocks, explosions and the trail are too many.
 */
function glow(ctx: CanvasRenderingContext2D, fill: string, color: string, blur: number) {
  ctx.fillStyle = fill;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * (ctx.canvas.width / WIDTH);
}

/** Stripes or checks of PATTERN_CELL, centered in the rectangle, in one fill. */
function fillPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pattern: Exclude<BrickPattern, "solid">,
) {
  const s = PATTERN_CELL;
  const cols = Math.floor(w / s);
  const rows = Math.floor(h / s);
  const ox = x + Math.floor((w - cols * s) / 2);
  const oy = y + Math.floor((h - rows * s) / 2);
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const on = pattern === "hstripes" ? r % 2 === 1 : pattern === "vstripes" ? c % 2 === 1 : (r + c) % 2 === 0;
      if (on) ctx.rect(ox + c * s, oy + r * s, s, s);
    }
  }
  ctx.fill();
}

/** Fill (whole or patterned) and a solid border inside the rectangle, without glow. */
function drawBrick(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  style: BrickStyle,
  palette: BloqueBusterPalette,
) {
  const grid = palette.pixelSnap;
  const x = snap(rx, grid);
  const y = snap(ry, grid);
  const w = snap(rw, grid);
  const h = snap(rh, grid);
  const border = palette.brickBorder;
  ctx.save();
  ctx.fillStyle = style.fill;
  ctx.globalAlpha *= palette.brickFillAlpha;
  if (style.pattern === "solid") ctx.fillRect(x, y, w, h);
  else fillPattern(ctx, x + border, y + border, w - 2 * border, h - 2 * border, style.pattern);
  ctx.restore();
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = border;
  // The stroke is centered on the path: half a border in keeps it inside the rectangle.
  const half = border / 2;
  ctx.strokeRect(x + half, y + half, w - border, h - border);
  if (palette.brickCore) {
    ctx.strokeStyle = palette.brickCore;
    ctx.lineWidth = BRICK_CORE_WIDTH;
    ctx.strokeRect(x + half, y + half, w - border, h - border);
  }
}

export class Paddle implements Rect {
  x = (WIDTH - PADDLE_W) / 2;
  readonly y = PADDLE_Y;
  readonly w = PADDLE_W;
  readonly h = PADDLE_H;

  /** Moves by dx without leaving the field. */
  move(dx: number) {
    this.x = clamp(this.x + dx, 0, WIDTH - this.w);
  }

  /** Puts the paddle's center at x without leaving the field (the original's mousemove). */
  centerAt(x: number) {
    this.x = clamp(x - this.w / 2, 0, WIDTH - this.w);
  }

  /** Seconds left of the glow after a hit. Drawing only: no rule of the game reads it. */
  private hitLeft = 0;

  /** The ball has just bounced on the paddle. */
  hit() {
    this.hitLeft = PADDLE_HIT_TIME;
  }

  update(dt: number) {
    this.hitLeft = Math.max(0, this.hitLeft - dt);
  }

  draw(ctx: CanvasRenderingContext2D, palette: BloqueBusterPalette) {
    const x = snap(this.x, palette.pixelSnap);
    const blur = palette.paddleGlow + palette.paddleHitGlow * (this.hitLeft / PADDLE_HIT_TIME);
    ctx.save();
    glow(ctx, palette.paddle, palette.paddle, blur);
    ctx.fillRect(x, this.y, this.w, this.h);
    ctx.restore();
    if (palette.paddleCore) {
      ctx.fillStyle = palette.paddleCore;
      const coreY = this.y + (this.h - PADDLE_CORE_H) / 2;
      ctx.fillRect(x + PADDLE_CORE_INSET, coreY, this.w - 2 * PADDLE_CORE_INSET, PADDLE_CORE_H);
    }
  }
}

export class Ball implements Rect {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  readonly w = BALL_SIZE;
  readonly h = BALL_SIZE;

  /** Recent centers for the trail, oldest first. Drawing only: no rule of the game reads it. */
  private trail: { x: number; y: number; age: number }[] = [];

  /** Centered on the paddle and already moving up and right, as initBall() in the original. */
  serve(paddle: Paddle, speed: number) {
    this.x = paddle.x + (paddle.w - this.w) / 2;
    this.y = paddle.y - this.h;
    this.vx = BASE_BALL_VX * speed;
    this.vy = BASE_BALL_VY * speed;
    this.trail = [];
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  /** Records the center for the trail and forgets what is older than `keep` seconds (0 = no trail). */
  trace(dt: number, keep: number) {
    for (const p of this.trail) p.age += dt;
    while (this.trail.length > 0 && this.trail[0].age >= keep) this.trail.shift();
    if (keep > 0) this.trail.push({ x: this.x + this.w / 2, y: this.y + this.h / 2, age: 0 });
  }

  /** A circle centered in its 16×16 box, or the box itself. Collisions always use the box. */
  draw(ctx: CanvasRenderingContext2D, palette: BloqueBusterPalette) {
    const grid = palette.pixelSnap;
    const trail = palette.ballTrail;
    if (trail) {
      // Ghosts that shrink and fade with age, without glow.
      ctx.save();
      ctx.fillStyle = trail.color;
      for (const p of this.trail) {
        const t = 1 - p.age / trail.time;
        if (t <= 0) continue;
        ctx.globalAlpha = trail.alpha * t;
        ctx.beginPath();
        ctx.arc(snap(p.x, grid), snap(p.y, grid), (this.w / 2) * (TRAIL_MIN_SCALE + (1 - TRAIL_MIN_SCALE) * t), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    glow(ctx, palette.ball, palette.ballGlowColor, palette.ballGlow);
    if (palette.ballShape === "square") {
      ctx.fillRect(snap(this.x, grid), snap(this.y, grid), this.w, this.h);
    } else {
      ctx.beginPath();
      ctx.arc(snap(this.x + this.w / 2, grid), snap(this.y + this.h / 2, grid), this.w / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class Block implements Rect {
  readonly x: number;
  readonly y: number;
  readonly w = BLOCK_W;
  readonly h = BLOCK_H;
  readonly color: BlockColor;
  alive = true;

  constructor(col: number, row: number, color: BlockColor) {
    this.x = BLOCKS_ORIGIN_X + col * BLOCK_W;
    this.y = BLOCKS_ORIGIN_Y + row * BLOCK_H;
    this.color = color;
  }

  /** 2 units smaller than its cell, so neighbors show a gap. Collisions use the whole cell. */
  draw(ctx: CanvasRenderingContext2D, palette: BloqueBusterPalette) {
    const i = BLOCK_INSET;
    drawBrick(ctx, this.x + i, this.y + i, this.w - 2 * i, this.h - 2 * i, palette.bricks[this.color], palette);
  }
}

/** Plays where a block was destroyed, for EXPLOSION_DURATION, in 4 steps of 37.5 ms like the original's frames. */
export class Explosion {
  private elapsed = 0;
  private readonly block: Block;

  constructor(block: Block) {
    this.block = block;
  }

  get done() {
    return this.elapsed >= EXPLOSION_DURATION;
  }

  update(dt: number) {
    this.elapsed += dt;
  }

  /** 0, 1, 2 or 3. */
  private get step() {
    return Math.min(Math.floor((this.elapsed / EXPLOSION_DURATION) * EXPLOSION_STEPS), EXPLOSION_STEPS - 1);
  }

  /** The block grows around its center and fades: steps 0–3 go from 100 % to 130 % and 1 to 0.25. */
  draw(ctx: CanvasRenderingContext2D, palette: BloqueBusterPalette) {
    const { x, y, w, h, color } = this.block;
    const t = this.step / (EXPLOSION_STEPS - 1);
    const scale = 1 + EXPLOSION_GROWTH * t;
    const ew = (w - 2 * BLOCK_INSET) * scale;
    const eh = (h - 2 * BLOCK_INSET) * scale;
    ctx.save();
    ctx.globalAlpha = 1 - (1 - EXPLOSION_MIN_ALPHA) * t;
    drawBrick(ctx, x + (w - ew) / 2, y + (h - eh) / 2, ew, eh, palette.bricks[color], palette);
    ctx.restore();
  }
}
