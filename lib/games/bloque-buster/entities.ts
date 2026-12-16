/**
 * BLOQUE BUSTER entities, ported from references/started-games/04-arkanoid/game.js (SPEC 08).
 * Sizes, speeds, points and timings are the original values.
 */

import type { BlockColor } from "@/lib/games/bloque-buster/levels";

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

/** Arcade Vault palette: same values as the tokens in app/globals.css, which a canvas cannot read. */
export const COLORS = {
  blocks: {
    red: "#ff3b5c", // neon red (CASCADA)
    yellow: "#f5ff00", // --yellow
    cyan: "#00f5ff", // --cyan
    magenta: "#ff006e", // --magenta
    hotpink: "#ff8200", // accent orange (Asteroides' flame)
    green: "#00ff88", // --green
    gray: "#8a8fb5", // --ink-dim
  } satisfies Record<BlockColor, string>,
  paddle: "#00f5ff", // --cyan (the game's catalog color)
  ball: "#e6e9ff", // --ink
  background: "#000",
} as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Axis-aligned overlap, as collideAABB() in the original. */
export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Glow of the paddle and the ball, in game units. Blocks and explosions have none (too many). */
const PADDLE_GLOW = 18;
const BALL_GLOW = 14;
/** Blocks: fill opacity, border width, and gap to the cell edge on each side (2 units in all). */
const BLOCK_FILL_ALPHA = 0.25;
const BLOCK_BORDER = 2;
const BLOCK_INSET = 1;
/** Explosions grow up to this much and fade to this opacity over their 4 steps. */
const EXPLOSION_GROWTH = 0.3;
const EXPLOSION_MIN_ALPHA = 0.25;

/**
 * Sets the fill color with a neon halo around it. Call it between save() and restore().
 * shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
 */
function neon(ctx: CanvasRenderingContext2D, color: string, blur: number) {
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * (ctx.canvas.width / WIDTH);
}

/** Tinted fill and a solid border inside the rectangle, without glow. */
function drawBrick(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha *= BLOCK_FILL_ALPHA;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = color;
  ctx.lineWidth = BLOCK_BORDER;
  // The stroke is centered on the path: half a border in keeps it inside the rectangle.
  const half = BLOCK_BORDER / 2;
  ctx.strokeRect(x + half, y + half, w - BLOCK_BORDER, h - BLOCK_BORDER);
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

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    neon(ctx, COLORS.paddle, PADDLE_GLOW);
    ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.restore();
  }
}

export class Ball implements Rect {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  readonly w = BALL_SIZE;
  readonly h = BALL_SIZE;

  /** Centered on the paddle and already moving up and right, as initBall() in the original. */
  serve(paddle: Paddle, speed: number) {
    this.x = paddle.x + (paddle.w - this.w) / 2;
    this.y = paddle.y - this.h;
    this.vx = BASE_BALL_VX * speed;
    this.vy = BASE_BALL_VY * speed;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  /** A circle centered in its 16×16 box. Collisions still use the box. */
  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    neon(ctx, COLORS.ball, BALL_GLOW);
    ctx.beginPath();
    ctx.arc(this.x + this.w / 2, this.y + this.h / 2, this.w / 2, 0, Math.PI * 2);
    ctx.fill();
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
  draw(ctx: CanvasRenderingContext2D) {
    const i = BLOCK_INSET;
    drawBrick(ctx, this.x + i, this.y + i, this.w - 2 * i, this.h - 2 * i, COLORS.blocks[this.color]);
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
  draw(ctx: CanvasRenderingContext2D) {
    const { x, y, w, h, color } = this.block;
    const t = this.step / (EXPLOSION_STEPS - 1);
    const scale = 1 + EXPLOSION_GROWTH * t;
    const ew = (w - 2 * BLOCK_INSET) * scale;
    const eh = (h - 2 * BLOCK_INSET) * scale;
    ctx.save();
    ctx.globalAlpha = 1 - (1 - EXPLOSION_MIN_ALPHA) * t;
    drawBrick(ctx, x + (w - ew) / 2, y + (h - eh) / 2, ew, eh, COLORS.blocks[color]);
    ctx.restore();
  }
}
