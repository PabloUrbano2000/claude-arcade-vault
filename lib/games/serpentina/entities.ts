/**
 * SERPENTINA entities, designed from scratch for Arcade Vault (SPEC 09).
 * The grid fills the whole 800×600 play field: 40×30 cells of 20 units.
 * The fruits are pixel art from fruits.ts (SPEC 10).
 */

import { FRUIT_SPRITES, type FruitKind } from "@/lib/games/serpentina/fruits";

/** Size of the play field in game units. CSS decides the visible size. */
export const WIDTH = 800;
export const HEIGHT = 600;

export const CELL = 20;
export const COLS = WIDTH / CELL; // 40
export const ROWS = HEIGHT / CELL; // 30

export const START_LENGTH = 3;
/** Steps per second. */
export const START_SPEED = 8;
export const SPEED_STEP = 0.25;
export const MAX_SPEED = 20;

export const POINTS_PER_FRUIT = 10;
/** Cells the snake grows per fruit. */
export const GROWTH = 1;
/** Turns that can wait for the next steps. */
export const TURN_QUEUE = 2;

/** Arcade Vault palette: same values as the tokens in app/globals.css, which a canvas cannot read. */
export const COLORS = {
  body: "#00ff88", // --green (the game's catalog color)
  head: "#9dffd0", // --green, lighter
  crashed: "#ff3b5c", // neon red (CASCADA)
  border: "rgba(0, 255, 136, 0.35)", // --green at 35 %
  gridDot: "rgba(138, 143, 181, 0.15)", // --ink-dim at 15 %
  eye: "#000",
  background: "#000",
} as const;

/** Segments: size inside their 20-unit cell (2 units of gap) and corner radius. */
const SEGMENT = 18;
const SEGMENT_RADIUS = 4;
/** Eyes: size, distance ahead of the head's center and to each side of it. */
const EYE_SIZE = 3;
const EYE_FORWARD = 4;
const EYE_SPREAD = 4;
/** Fruits: 10×10 pixels of 2 units fill their 20-unit cell. */
const FRUIT_GRID = 10;
const FRUIT_PIXEL = CELL / FRUIT_GRID;
/** The fruit's halo beats between these two blurs, once every FRUIT_PULSE_PERIOD seconds. */
const FRUIT_GLOW_MIN = 8;
const FRUIT_GLOW_MAX = 16;
const FRUIT_PULSE_PERIOD = 0.8;
/** Glow in game units, only on the head and the fruit (the body can be hundreds of segments). */
const HEAD_GLOW = 14;
const GRID_DOT = 2;
const BORDER_WIDTH = 2;

export type Direction = "up" | "down" | "left" | "right";

export const VECTORS: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export const OPPOSITE: Record<Direction, Direction> = { up: "down", down: "up", left: "right", right: "left" };

export interface Cell {
  col: number;
  row: number;
}

export const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;
const insideGrid = (c: Cell) => c.col >= 0 && c.col < COLS && c.row >= 0 && c.row < ROWS;

/** Steps per second after eating `fruitsEaten` fruits. */
export const speedFor = (fruitsEaten: number) => Math.min(MAX_SPEED, START_SPEED + fruitsEaten * SPEED_STEP);

export class Snake {
  /** From the head to the tail. */
  cells: Cell[];
  direction: Direction = "right";
  crashed = false;
  /** Cells still to grow: while > 0 the tail does not move. */
  private growth = 0;

  constructor() {
    const head = { col: COLS / 2, row: ROWS / 2 }; // (20, 15)
    this.cells = Array.from({ length: START_LENGTH }, (_, i) => ({ col: head.col - i, row: head.row }));
  }

  get head(): Cell {
    return this.cells[0];
  }

  get length() {
    return this.cells.length;
  }

  /** The cell the head moves into on the next step, in the current direction. */
  nextHead(): Cell {
    const { dx, dy } = VECTORS[this.direction];
    return { col: this.head.col + dx, row: this.head.row + dy };
  }

  /**
   * Whether moving the head into `cell` ends the run: outside the grid or onto the body.
   * The tail cell does not count when the tail moves away on this same step.
   */
  collides(cell: Cell, growing: boolean): boolean {
    if (!insideGrid(cell)) return true;
    const body = growing ? this.cells : this.cells.slice(0, -1);
    return body.some((c) => sameCell(c, cell));
  }

  /** Cells the tail stays still on the next steps. */
  grow(cells: number) {
    this.growth += cells;
  }

  /** Whether the tail stays still on the next step. */
  get growing() {
    return this.growth > 0;
  }

  advance(cell: Cell) {
    this.cells.unshift(cell);
    if (this.growth > 0) this.growth--;
    else this.cells.pop();
  }

  occupies(cell: Cell) {
    return this.cells.some((c) => sameCell(c, cell));
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    // The whole body in one path and one fill, without glow: it can be hundreds of segments.
    ctx.fillStyle = COLORS.body;
    ctx.beginPath();
    for (let i = this.cells.length - 1; i > 0; i--) segmentPath(ctx, this.cells[i]);
    ctx.fill();

    neon(ctx, this.crashed ? COLORS.crashed : COLORS.head, HEAD_GLOW);
    ctx.beginPath();
    segmentPath(ctx, this.head);
    ctx.fill();
    ctx.restore();

    this.drawEyes(ctx);
  }

  /** Two eyes near the front edge of the head, looking where it moves. */
  private drawEyes(ctx: CanvasRenderingContext2D) {
    const { dx, dy } = VECTORS[this.direction];
    const cx = this.head.col * CELL + CELL / 2;
    const cy = this.head.row * CELL + CELL / 2;
    ctx.fillStyle = COLORS.eye;
    for (const side of [-1, 1]) {
      // Forward along the direction, sideways along its perpendicular (-dy, dx).
      const x = cx + dx * EYE_FORWARD - dy * EYE_SPREAD * side;
      const y = cy + dy * EYE_FORWARD + dx * EYE_SPREAD * side;
      ctx.fillRect(x - EYE_SIZE / 2, y - EYE_SIZE / 2, EYE_SIZE, EYE_SIZE);
    }
  }
}

export class Fruit {
  readonly cell: Cell;
  readonly kind: FruitKind;
  /** Seconds since it appeared, for the pulse. */
  private age = 0;

  constructor(cell: Cell, kind: FruitKind) {
    this.cell = cell;
    this.kind = kind;
  }

  update(dt: number) {
    this.age += dt;
  }

  /**
   * One path and one fill per color, at most 4 per fruit. Only the body (the first color)
   * gets the halo, so the shadows do not pile up; the size never changes, to keep it crisp.
   */
  draw(ctx: CanvasRenderingContext2D) {
    const { pixels, colors, glow } = FRUIT_SPRITES[this.kind];
    const beat = 0.5 + 0.5 * Math.sin((this.age / FRUIT_PULSE_PERIOD) * Math.PI * 2);
    const x0 = this.cell.col * CELL;
    const y0 = this.cell.row * CELL;

    ctx.save();
    Object.entries(colors).forEach(([char, color], i) => {
      if (i === 0) neon(ctx, glow, FRUIT_GLOW_MIN + (FRUIT_GLOW_MAX - FRUIT_GLOW_MIN) * beat);
      else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = color;
      }
      ctx.beginPath();
      pixels.forEach((row, py) => {
        for (let px = 0; px < FRUIT_GRID; px++) {
          if (row[px] === char) ctx.rect(x0 + px * FRUIT_PIXEL, y0 + py * FRUIT_PIXEL, FRUIT_PIXEL, FRUIT_PIXEL);
        }
      });
      ctx.fill();
    });
    ctx.restore();
  }
}

/** Every cell the snake does not cover, to place a fruit uniformly among them. */
export function freeCells(snake: Snake): Cell[] {
  const taken = new Set(snake.cells.map((c) => c.row * COLS + c.col));
  const free: Cell[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) if (!taken.has(row * COLS + col)) free.push({ col, row });
  }
  return free;
}

/** Black field with a dot on every inner cell corner and a thin border around the grid. */
export function drawGrid(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // All the dots in one path: about 1 100 rects, a single fill.
  ctx.fillStyle = COLORS.gridDot;
  ctx.beginPath();
  for (let row = 1; row < ROWS; row++) {
    for (let col = 1; col < COLS; col++) {
      ctx.rect(col * CELL - GRID_DOT / 2, row * CELL - GRID_DOT / 2, GRID_DOT, GRID_DOT);
    }
  }
  ctx.fill();

  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = BORDER_WIDTH;
  ctx.strokeRect(BORDER_WIDTH / 2, BORDER_WIDTH / 2, WIDTH - BORDER_WIDTH, HEIGHT - BORDER_WIDTH);
  ctx.restore();
}

/** Adds an 18×18 rounded square, centered in its cell, to the current path. */
function segmentPath(ctx: CanvasRenderingContext2D, c: Cell) {
  const inset = (CELL - SEGMENT) / 2;
  ctx.roundRect(c.col * CELL + inset, c.row * CELL + inset, SEGMENT, SEGMENT, SEGMENT_RADIUS);
}

/**
 * Sets the fill color with a neon halo around it. Call it between save() and restore().
 * shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
 */
function neon(ctx: CanvasRenderingContext2D, color: string, blur: number) {
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * (ctx.canvas.width / WIDTH);
}
