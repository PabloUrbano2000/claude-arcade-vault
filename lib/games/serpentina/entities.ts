/**
 * SERPENTINA entities, designed from scratch for Arcade Vault (SPEC 09).
 * The grid fills the whole 800×600 play field: 40×30 cells of 20 units.
 * The fruits are pixel art from fruits.ts (SPEC 10). Colors, drawing sizes and glow come from the
 * active skin's palette (skins.ts, SPEC 12), which only drawing reads.
 */

import { FRUIT_SPRITES, type FruitKind, type FruitSprite } from "@/lib/games/serpentina/fruits";
import type { BiteWave, SerpentinaPalette } from "@/lib/games/serpentina/skins";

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

// ── Drawing: shared by every skin; colors, sizes and glow that change come from the palette ──

/** Eyes: distance ahead of the head's center and to each side of it. */
const EYE_FORWARD = 4;
const EYE_SPREAD = 4;
/** Fruits: 10×10 pixels of 2 units fill their 20-unit cell. */
const FRUIT_GRID = 10;
const FRUIT_PIXEL = CELL / FRUIT_GRID;
/** The fruit's halo beats between the palette's two blurs once every FRUIT_PULSE_PERIOD seconds. */
const FRUIT_PULSE_PERIOD = 0.8;
/** The last segment of a bite wave is this fraction of a segment's size (palette.biteWave). */
const BITE_MIN_SCALE = 0.4;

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

  /** Without `cells`, the starting snake: 3 cells in the middle, heading right. */
  constructor(cells?: readonly Cell[]) {
    const head = { col: COLS / 2, row: ROWS / 2 }; // (20, 15)
    this.cells = cells
      ? cells.map((c) => ({ ...c }))
      : Array.from({ length: START_LENGTH }, (_, i) => ({ col: head.col - i, row: head.row }));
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

  /** Bites running down the body: seconds since each one and the fruit eaten. Drawing only. */
  private bites: { age: number; kind: FruitKind }[] = [];

  /** A fruit has just been eaten. Drawing only (the bite wave of NEÓN): no rule of the game reads it. */
  bite(kind: FruitKind) {
    this.bites.push({ age: 0, kind });
  }

  /** Ages the bites and forgets the ones past the tail. Without a wave there is nothing to keep. */
  update(dt: number, wave: BiteWave | null) {
    if (!wave) {
      this.bites = [];
      return;
    }
    for (const b of this.bites) b.age += dt;
    this.bites = this.bites.filter((b) => b.age * wave.speed - wave.length < this.cells.length);
  }

  draw(ctx: CanvasRenderingContext2D, palette: SerpentinaPalette) {
    ctx.save();
    // The whole body in one path and one fill, without glow: it can be hundreds of segments.
    const { segmentSize: size, segmentRadius: radius } = palette;
    ctx.fillStyle = palette.body;
    ctx.beginPath();
    for (let i = this.cells.length - 1; i > 0; i--) segmentPath(ctx, this.cells[i], size, radius);
    ctx.fill();

    // NEÓN only: the eaten fruit's color and the tube, both under the head and without glow.
    this.drawBites(ctx, palette);
    this.drawCore(ctx, palette);

    // The crashed head and its halo share one color.
    const head = this.crashed ? palette.crashed : palette.head;
    glow(ctx, head, this.crashed ? palette.crashed : palette.headGlowColor, palette.headGlow);
    ctx.beginPath();
    segmentPath(ctx, this.head, size, radius);
    ctx.fill();
    ctx.restore();

    this.drawEyes(ctx, palette);
  }

  /**
   * Each bite's front moves from the head to the tail at `speed` segments per second, in the eaten
   * fruit's body color: `length` segments, the front one at full size and the ones behind it
   * shrinking to BITE_MIN_SCALE. Solid color, so it never blends into a muddy tone.
   */
  private drawBites(ctx: CanvasRenderingContext2D, palette: SerpentinaPalette) {
    const wave = palette.biteWave;
    if (!wave) return;
    for (const { age, kind } of this.bites) {
      const front = age * wave.speed;
      const last = Math.min(this.cells.length - 1, Math.floor(front));
      ctx.fillStyle = palette.fruits[kind].body;
      ctx.beginPath();
      // From index 1: the head is drawn on top anyway.
      for (let i = Math.max(1, Math.ceil(front - wave.length)); i <= last; i++) {
        const scale = BITE_MIN_SCALE + (1 - BITE_MIN_SCALE) * (1 - (front - i) / wave.length);
        segmentPath(ctx, this.cells[i], palette.segmentSize * scale, palette.segmentRadius * scale);
      }
      ctx.fill();
    }
  }

  /** A line through the cell centers, from the tail to the head, in one stroke (palette.bodyCore). */
  private drawCore(ctx: CanvasRenderingContext2D, palette: SerpentinaPalette) {
    const core = palette.bodyCore;
    if (!core || this.cells.length < 2) return;
    ctx.strokeStyle = core.color;
    ctx.lineWidth = core.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = this.cells.length - 1; i >= 0; i--) {
      const x = this.cells[i].col * CELL + CELL / 2;
      const y = this.cells[i].row * CELL + CELL / 2;
      if (i === this.cells.length - 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /** Two eyes near the front edge of the head, looking where it moves. */
  private drawEyes(ctx: CanvasRenderingContext2D, palette: SerpentinaPalette) {
    const { dx, dy } = VECTORS[this.direction];
    const cx = this.head.col * CELL + CELL / 2;
    const cy = this.head.row * CELL + CELL / 2;
    const size = palette.eyeSize;
    ctx.fillStyle = palette.eye;
    for (const side of [-1, 1]) {
      // Forward along the direction, sideways along its perpendicular (-dy, dx).
      const x = cx + dx * EYE_FORWARD - dy * EYE_SPREAD * side;
      const y = cy + dy * EYE_FORWARD + dx * EYE_SPREAD * side;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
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
   * One path and one fill per part, at most 4 per fruit, in the palette's colors. Only the body
   * (the first part) gets the halo, so the shadows do not pile up; the size never changes, to keep
   * it crisp.
   */
  draw(ctx: CanvasRenderingContext2D, palette: SerpentinaPalette) {
    const { pixels, parts }: FruitSprite = FRUIT_SPRITES[this.kind];
    const colors: Readonly<Record<string, string>> = palette.fruits[this.kind];
    const beat = 0.5 + 0.5 * Math.sin((this.age / FRUIT_PULSE_PERIOD) * Math.PI * 2);
    const blur = palette.fruitGlowMin + (palette.fruitGlowMax - palette.fruitGlowMin) * beat;
    const x0 = this.cell.col * CELL;
    const y0 = this.cell.row * CELL;

    ctx.save();
    for (const [char, part] of Object.entries(parts)) {
      const color = colors[part];
      if (part === "body") glow(ctx, color, color, blur);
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
    }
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

/** The field with a dot on every inner cell corner and a border inside the grid's perimeter. */
export function drawGrid(ctx: CanvasRenderingContext2D, palette: SerpentinaPalette) {
  ctx.save();
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // All the dots in one path: about 1 100 rects, a single fill.
  const dot = palette.gridDotSize;
  ctx.fillStyle = palette.gridDot;
  ctx.beginPath();
  for (let row = 1; row < ROWS; row++) {
    for (let col = 1; col < COLS; col++) {
      ctx.rect(col * CELL - dot / 2, row * CELL - dot / 2, dot, dot);
    }
  }
  ctx.fill();

  // The stroke is centered on the path: half a border in keeps it inside the field.
  const border = palette.borderWidth;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = border;
  ctx.strokeRect(border / 2, border / 2, WIDTH - border, HEIGHT - border);
  ctx.restore();
}

/** Adds a rounded square, centered in its cell, to the current path. */
function segmentPath(ctx: CanvasRenderingContext2D, c: Cell, size: number, radius: number) {
  const inset = (CELL - size) / 2;
  ctx.roundRect(c.col * CELL + inset, c.row * CELL + inset, size, size, radius);
}

/**
 * Sets the fill color with a halo around it (none with blur 0). Call it between save() and
 * restore(). shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
 * Only the head and the fruit's body glow: the body can be hundreds of segments.
 */
function glow(ctx: CanvasRenderingContext2D, fill: string, color: string, blur: number) {
  ctx.fillStyle = fill;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * (ctx.canvas.width / WIDTH);
}
