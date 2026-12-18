import { Afterglow } from "@/lib/games/caida/afterglow";
import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  HARD_DROP_POINTS,
  HEIGHT,
  KICKS,
  LINE_SCORES,
  PIECES,
  ROWS,
  SOFT_DROP_POINTS,
  WIDTH,
  type Board,
  type Cell,
  type Piece,
  type PieceType,
  collide,
  createBoard,
  dropInterval,
  fullRows,
  landingRow,
  levelFor,
  randomPiece,
  rotateCW,
} from "@/lib/games/caida/entities";
import { PALETTES, paletteFor, type BlockPattern, type CaidaPalette, type PieceStyle } from "@/lib/games/caida/skins";
import type { GameCallbacks, GameEngine, GameStats } from "@/lib/games/types";

export type CaidaAction = "left" | "right" | "rotate" | "down" | "drop";

/** Held left/right: first repeat after this delay, then one column per interval (s). */
const REPEAT_DELAY = 0.17;
const REPEAT_INTERVAL = 0.05;
/** Held down: one row per interval (s). */
const SOFT_DROP_INTERVAL = 0.05;
const MAX_FRAME_TIME = 0.05;
const MAX_PIXEL_RATIO = 2;

/** Gap between a "tube" block's fill and its cell, in game units: the fill is 24×24. */
const TUBE_INSET = 3;
/**
 * Gap between a "pixel" block and its cell: 26×26, the same footprint as a tube block with its
 * outline, so the gaps between blocks do not change.
 */
const PIXEL_INSET = 2;

/** The mark inside a "pixel" block: "#" = lit cell of a 3×3 grid (RETRO, SPEC 14). */
const PATTERNS: Readonly<Record<BlockPattern, readonly string[]>> = {
  solid: ["###", "###", "###"],
  hollow: ["...", "...", "..."],
  bar: ["...", "###", "..."],
  pipe: [".#.", ".#.", ".#."],
  plus: [".#.", "###", ".#."],
  dot: ["...", ".#.", "..."],
  diag: ["#..", ".#.", "..#"],
  corners: ["#.#", "...", "#.#"],
};

interface BlockLook {
  alpha: number;
  /** shadowBlur halo: only for the falling piece and the next one. */
  glow: boolean;
  /** Drawn with the palette's ghost style, if it has one. */
  ghost: boolean;
}

const FIXED: BlockLook = { alpha: 1, glow: false, ghost: false };
const LIVE: BlockLook = { alpha: 1, glow: true, ghost: false };

/**
 * Start-screen preview (SPEC 14): the other 7 pieces stacked on the floor (rows 15–19, no full
 * row), a T on the top row with its ghost on the stack, and the nut as the next piece. Fixed: it
 * never draws a random number, so the pieces of the run do not change.
 */
const PREVIEW_STACK = [
  ".......Z..",
  "....SSZZL.",
  "NNNSSJZ.L.",
  "N.NOOJJJLL",
  "NNNOOIIII.",
] as const;
const PREVIEW_TYPES: Partial<Record<string, PieceType>> = { I: 1, O: 2, T: 3, S: 4, Z: 5, J: 6, L: 7, N: 8 };
/**
 * The T against the left wall: its ghost lands on the nut (rows 15–16), below the start screen's
 * text, and in RETRO the dim empty ghost sits right above the bright empty nut.
 */
const PREVIEW_PIECE_X = 0;

function previewBoard(): Board {
  const board = createBoard();
  const top = ROWS - PREVIEW_STACK.length;
  PREVIEW_STACK.forEach((cells, r) =>
    [...cells].forEach((key, c) => {
      const type = PREVIEW_TYPES[key];
      if (type) board[top + r][c] = type;
    }),
  );
  return board;
}

const previewPiece = (type: PieceType, x: number): Piece => ({
  type,
  shape: PIECES[type].map((cells) => [...cells]),
  x,
  y: 0,
});

/** "idle" = no run started yet: the start screen, which previews the active skin. */
type State = "idle" | "playing" | "gameover";
type Horizontal = "left" | "right";

export class CaidaEngine implements GameEngine<CaidaAction> {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GameCallbacks;

  /** Active skin (SPEC 14). Only drawing reads it. */
  private palette: CaidaPalette = PALETTES.clasico;
  /** NEÓN's trails and line flashes: drawing state, never read by the game. */
  private readonly afterglow = new Afterglow();
  /** What the start screen shows. Never part of a run. */
  private readonly preview = {
    board: previewBoard(),
    piece: previewPiece(3, PREVIEW_PIECE_X),
    next: previewPiece(8, 0),
  };

  private state: State = "idle";
  private board: Board = createBoard();
  private current: Piece | null = null;
  private next: Piece = randomPiece();

  private score = 0;
  private lines = 0;
  private level = 1;
  private lives = 1;
  /** Seconds since the piece last fell one row by gravity. */
  private dropAccum = 0;

  private readonly held: Record<CaidaAction, boolean> = {
    left: false,
    right: false,
    rotate: false,
    down: false,
    drop: false,
  };
  /** Set on each press, not while held: one action per press. */
  private rotatePressed = false;
  private dropPressed = false;
  private shiftPressed = false;
  private softPressed = false;
  /** With both held, the last one pressed wins. */
  private horizontal: Horizontal | null = null;
  private shiftTimer = 0;
  private softTimer = 0;

  private frame: number | null = null;
  private lastTime: number | null = null;
  private lastStats: GameStats | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.canvas = canvas;
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.resize();
    // Preview for the start screen, with CLÁSICO until the player sets the chosen skin.
    this.draw();
  }

  /** Switches the look without touching the run, and redraws now if the loop is stopped. */
  setSkin(skin: string) {
    this.palette = paletteFor(skin);
    if (this.frame === null) this.draw();
  }

  start() {
    this.stopLoop();
    this.resize();
    this.board = createBoard();
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.lives = 1;
    this.dropAccum = 0;
    this.resetInput();
    this.afterglow.reset();
    this.lastStats = null;
    this.state = "playing";
    this.next = randomPiece();
    this.spawn();
    this.emitStats();
    this.startLoop();
  }

  pause() {
    this.stopLoop();
  }

  resume() {
    if (this.state === "playing") this.startLoop();
  }

  finish() {
    if (this.state === "playing") this.gameOver();
  }

  setInput(action: CaidaAction, pressed: boolean) {
    const wasHeld = this.held[action];
    this.held[action] = pressed;

    if (action === "rotate") {
      if (pressed && !wasHeld) this.rotatePressed = true;
    } else if (action === "drop") {
      if (pressed && !wasHeld) this.dropPressed = true;
    } else if (action === "down") {
      if (pressed && !wasHeld) {
        this.softPressed = true;
        this.softTimer = SOFT_DROP_INTERVAL;
      }
    } else if (pressed && !wasHeld) {
      this.horizontal = action;
      this.shiftPressed = true;
      this.shiftTimer = REPEAT_DELAY;
    } else if (!pressed && this.horizontal === action) {
      // The other direction, if still held, takes over after a fresh delay.
      const other: Horizontal = action === "left" ? "right" : "left";
      this.horizontal = this.held[other] ? other : null;
      this.shiftTimer = REPEAT_DELAY;
    }
  }

  destroy() {
    this.stopLoop();
    this.state = "idle";
  }

  // ── Loop ──────────────────────────────────────────────────────────────────

  private startLoop() {
    if (this.frame !== null) return;
    // Forget the last timestamp so the time spent paused is not simulated.
    this.lastTime = null;
    this.frame = requestAnimationFrame(this.loop);
  }

  private stopLoop() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private readonly loop = (time: number) => {
    const dt = this.lastTime === null ? 0 : Math.min((time - this.lastTime) / 1000, MAX_FRAME_TIME);
    this.lastTime = time;
    this.frame = requestAnimationFrame(this.loop);
    this.update(dt);
    this.draw();
    if (this.state === "gameover") this.stopLoop();
  };

  // ── Update ────────────────────────────────────────────────────────────────

  private update(dt: number) {
    this.afterglow.update(dt); // drawing only
    if (this.state !== "playing") return;

    if (this.rotatePressed) {
      this.rotatePressed = false;
      this.tryRotate();
    }

    if (this.shiftPressed) {
      this.shiftPressed = false;
      this.shift();
    } else if (this.horizontal) {
      this.shiftTimer -= dt;
      while (this.shiftTimer <= 0) {
        this.shift();
        this.shiftTimer += REPEAT_INTERVAL;
      }
    }

    if (this.dropPressed) {
      this.dropPressed = false;
      this.hardDrop();
    }

    if (this.softPressed) {
      this.softPressed = false;
      this.softDrop();
    } else if (this.held.down) {
      this.softTimer -= dt;
      while (this.softTimer <= 0 && this.state === "playing") {
        this.softDrop();
        this.softTimer += SOFT_DROP_INTERVAL;
      }
    }

    if (this.state !== "playing") return;
    this.dropAccum += dt;
    if (this.dropAccum >= dropInterval(this.level)) {
      this.dropAccum = 0;
      const piece = this.current!;
      if (!collide(this.board, piece.shape, piece.x, piece.y + 1)) piece.y++;
      else this.lockPiece();
    }

    this.emitStats();
  }

  private shift() {
    const piece = this.current;
    if (!piece || !this.horizontal) return;
    const dx = this.horizontal === "left" ? -1 : 1;
    if (!collide(this.board, piece.shape, piece.x + dx, piece.y)) piece.x += dx;
  }

  private tryRotate() {
    const piece = this.current;
    if (!piece) return;
    const rotated = rotateCW(piece.shape);
    for (const kick of KICKS) {
      if (!collide(this.board, rotated, piece.x + kick, piece.y)) {
        piece.shape = rotated;
        piece.x += kick;
        return;
      }
    }
  }

  private softDrop() {
    const piece = this.current;
    if (!piece || this.state !== "playing") return;
    if (!collide(this.board, piece.shape, piece.x, piece.y + 1)) {
      piece.y++;
      this.score += SOFT_DROP_POINTS;
    } else {
      this.lockPiece();
    }
  }

  private hardDrop() {
    const piece = this.current;
    if (!piece) return;
    const gy = this.ghostY(piece);
    this.score += (gy - piece.y) * HARD_DROP_POINTS;
    if (this.palette.dropTrail) this.afterglow.drop(piece, gy, this.palette.dropTrail.time); // drawing only
    piece.y = gy;
    this.lockPiece();
  }

  private ghostY(piece: Piece) {
    return landingRow(this.board, piece);
  }

  private lockPiece() {
    this.merge();
    if (this.palette.lineFlash) this.afterglow.flash(fullRows(this.board), this.palette.lineFlash.time); // drawing only
    this.clearLines();
    this.spawn();
  }

  private merge() {
    const piece = this.current!;
    piece.shape.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell && piece.y + r >= 0) this.board[piece.y + r][piece.x + c] = cell;
      }),
    );
  }

  private clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (this.board[r].every((v) => v !== 0)) {
        this.board.splice(r, 1);
        this.board.unshift(new Array<Cell>(COLS).fill(0));
        cleared++;
        r++; // the row that slid down must be checked again
      }
    }
    if (!cleared) return;
    this.lines += cleared;
    this.score += (LINE_SCORES[cleared] ?? 0) * this.level;
    this.level = levelFor(this.lines);
  }

  private spawn() {
    this.current = this.next;
    this.next = randomPiece();
    if (collide(this.board, this.current.shape, this.current.x, this.current.y)) this.gameOver();
  }

  private gameOver() {
    this.state = "gameover";
    this.current = null;
    this.lives = 0;
    this.resetInput();
    // The modal saves the HUD score, so it must be up to date before onGameOver.
    this.emitStats();
    this.callbacks.onGameOver(this.score);
  }

  private resetInput() {
    this.rotatePressed = false;
    this.dropPressed = false;
    this.shiftPressed = false;
    this.softPressed = false;
    this.horizontal = null;
  }

  private emitStats() {
    const { score, lives, level, lastStats: last } = this;
    if (last && last.score === score && last.lives === lives && last.level === level) return;
    this.lastStats = { score, lives, level };
    this.callbacks.onStats(this.lastStats);
  }

  // ── Draw ──────────────────────────────────────────────────────────────────

  /** Sharp lines on high-density screens, capped to keep mobile GPUs comfortable. */
  private resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.canvas.width = WIDTH * ratio;
    this.canvas.height = HEIGHT * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private draw() {
    const { ctx, palette } = this;
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // The start screen previews the active skin; a run draws its own state.
    const idle = this.state === "idle";
    const board = idle ? this.preview.board : this.board;
    const piece = idle ? this.preview.piece : this.current;
    this.drawBoard(board);
    if (piece) {
      const ghost: BlockLook = { alpha: palette.ghostAlpha, glow: false, ghost: true };
      this.drawShape(piece, BOARD_X, BOARD_Y, piece.x, landingRow(board, piece), ghost);
      this.drawShape(piece, BOARD_X, BOARD_Y, piece.x, piece.y, LIVE);
    }
    this.drawPanels(idle ? this.preview.next : this.next, idle ? 0 : this.lines);
  }

  /**
   * Grid, NEÓN's trails, fixed blocks, NEÓN's line flashes and frame. Fixed blocks have no glow: up
   * to 200 blurred shapes per frame is too much for phones.
   */
  private drawBoard(board: Board) {
    const { ctx, palette } = this;
    const w = COLS * BLOCK;
    const h = ROWS * BLOCK;

    // Lines on the cell edges: an odd width is shifted half a unit so it fills whole pixels.
    const offset = (palette.gridWidth % 2) / 2;
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = palette.gridWidth;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK + offset, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK + offset, BOARD_Y + h);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK + offset);
      ctx.lineTo(BOARD_X + w, BOARD_Y + r * BLOCK + offset);
    }
    ctx.stroke();

    this.afterglow.drawTrails(ctx, palette);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const cell = board[r][c];
        if (cell) this.drawBlock(BOARD_X + c * BLOCK, BOARD_Y + r * BLOCK, palette.pieces[cell], FIXED);
      }
    this.afterglow.drawFlashes(ctx, palette);

    // A faint outer line instead of a blur: the glow is kept for the moving pieces. The board is as
    // tall as the canvas, so a closed frame runs inside it at the top and bottom.
    const fw = palette.frameWidth;
    ctx.strokeStyle = palette.frame;
    if (palette.frameClosed) {
      ctx.lineWidth = fw;
      ctx.strokeRect(BOARD_X - fw / 2, BOARD_Y + fw / 2, w + fw, h - fw);
    } else {
      // Only the side walls, outside the board.
      ctx.fillStyle = palette.frame;
      ctx.fillRect(BOARD_X - fw, BOARD_Y, fw, h);
      ctx.fillRect(BOARD_X + w, BOARD_Y, fw, h);
    }
    if (palette.frameEchoAlpha > 0) {
      ctx.globalAlpha = palette.frameEchoAlpha;
      ctx.lineWidth = 1;
      ctx.strokeRect(BOARD_X - 5.5, BOARD_Y + 0.5, w + 11, h - 1);
      ctx.globalAlpha = 1;
    }
  }

  /** Score, lives and level live in the platform HUD: the panels only show the next piece and the lines. */
  private drawPanels(next: Piece, lines: number) {
    const { ctx, palette } = this;
    const leftX = BOARD_X / 2;
    const rightX = BOARD_X + COLS * BLOCK + BOARD_X / 2;
    const box = 4 * BLOCK;
    const boxX = leftX - box / 2;
    const boxY = 104;

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = palette.label;
    ctx.font = "14px monospace";
    ctx.fillText("SIGUIENTE", leftX, 84);
    ctx.fillText("LÍNEAS", rightX, 84);

    ctx.fillStyle = palette.value;
    ctx.font = "bold 32px monospace";
    ctx.fillText(String(lines), rightX, 136);

    // The 4×4 preview box, with the next piece centered in it. Its border grows outwards.
    const bw = palette.boxWidth;
    ctx.strokeStyle = palette.box;
    ctx.lineWidth = bw;
    ctx.strokeRect(boxX - 10 - bw / 2, boxY - 10 - bw / 2, box + 20 + bw, box + 20 + bw);
    const shape = next.shape;
    const offX = boxX + ((4 - shape[0].length) * BLOCK) / 2;
    const offY = boxY + ((4 - shape.length) * BLOCK) / 2;
    this.drawShape(next, offX, offY, 0, 0, LIVE);
  }

  private drawShape(piece: Piece, originX: number, originY: number, col: number, row: number, look: BlockLook) {
    const { palette } = this;
    piece.shape.forEach((cells, r) =>
      cells.forEach((cell, c) => {
        if (!cell) return;
        const style = look.ghost && palette.ghost ? palette.ghost : palette.pieces[cell];
        this.drawBlock(originX + (col + c) * BLOCK, originY + (row + r) * BLOCK, style, look);
      }),
    );
  }

  private drawBlock(x: number, y: number, style: PieceStyle, look: BlockLook) {
    if (this.palette.blockMode === "pixel") this.drawPixelBlock(x, y, style, look);
    else this.drawTubeBlock(x, y, style, look);
  }

  /** Halo of the falling and the next piece, in the color of their outline. */
  private setGlow(glow: boolean, color: string) {
    const { ctx, palette } = this;
    if (!glow || palette.pieceGlow <= 0) return;
    ctx.shadowColor = color;
    // shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
    ctx.shadowBlur = palette.pieceGlow * (this.canvas.width / WIDTH);
  }

  /** Neon tube block: dim fill, full-color outline and a thin highlight, like the original's top shine. */
  private drawTubeBlock(x: number, y: number, style: PieceStyle, { alpha, glow }: BlockLook) {
    const { ctx, palette } = this;
    const inset = TUBE_INSET;
    const size = BLOCK - inset * 2;
    ctx.save();
    ctx.globalAlpha = alpha * palette.blockFillAlpha;
    ctx.fillStyle = style.fill;
    this.fillPattern(x + inset, y + inset, size, style.pattern);

    ctx.globalAlpha = alpha;
    this.setGlow(glow, style.stroke);
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = palette.blockBorder;
    ctx.strokeRect(x + inset, y + inset, size, size);
    ctx.shadowBlur = 0;

    if (palette.blockCore) {
      ctx.strokeStyle = palette.blockCore;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + inset, y + inset, size, size);
    }
    if (palette.shine) {
      ctx.globalAlpha = alpha * palette.shine.alpha;
      ctx.fillStyle = palette.shine.color;
      ctx.fillRect(x + inset + 3, y + inset + 3, size - 6, 2);
    }
    ctx.restore();
  }

  /** Phosphor block: opaque border inside a 26×26 square and the pattern's mark in its 18×18 hole. */
  private drawPixelBlock(x: number, y: number, style: PieceStyle, { alpha, glow }: BlockLook) {
    const { ctx, palette } = this;
    const border = palette.blockBorder;
    const size = BLOCK - PIXEL_INSET * 2;
    const left = x + PIXEL_INSET;
    const top = y + PIXEL_INSET;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = style.fill;
    this.fillPattern(left + border, top + border, size - border * 2, style.pattern);

    this.setGlow(glow, style.stroke);
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = border;
    ctx.strokeRect(left + border / 2, top + border / 2, size - border, size - border);
    ctx.restore();
  }

  /** Fills the square with the current fillStyle: whole, or the lit cells of the pattern's mark. */
  private fillPattern(x: number, y: number, size: number, pattern: BlockPattern) {
    const { ctx } = this;
    if (pattern === "solid") {
      ctx.fillRect(x, y, size, size);
      return;
    }
    const mark = PATTERNS[pattern];
    const cell = size / mark.length;
    ctx.beginPath();
    mark.forEach((row, r) =>
      [...row].forEach((lit, c) => {
        if (lit === "#") ctx.rect(x + c * cell, y + r * cell, cell, cell);
      }),
    );
    ctx.fill();
  }
}
