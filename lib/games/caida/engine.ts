import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLORS,
  COLS,
  GHOST_ALPHA,
  HARD_DROP_POINTS,
  HEIGHT,
  KICKS,
  LINE_SCORES,
  ROWS,
  SOFT_DROP_POINTS,
  WIDTH,
  type Board,
  type Cell,
  type Piece,
  collide,
  createBoard,
  dropInterval,
  levelFor,
  randomPiece,
  rotateCW,
} from "@/lib/games/caida/entities";
import type { GameCallbacks, GameEngine, GameStats } from "@/lib/games/types";

export type CaidaAction = "left" | "right" | "rotate" | "down" | "drop";

/** Held left/right: first repeat after this delay, then one column per interval (s). */
const REPEAT_DELAY = 0.17;
const REPEAT_INTERVAL = 0.05;
/** Held down: one row per interval (s). */
const SOFT_DROP_INTERVAL = 0.05;
const MAX_FRAME_TIME = 0.05;
const MAX_PIXEL_RATIO = 2;

/** Board and panel colors, from the tokens in app/globals.css (a canvas cannot read them). */
const PALETTE = {
  frame: "#ff006e", // --magenta
  grid: "rgba(230, 233, 255, 0.05)", // --ink, faint
  label: "#8a8fb5", // --ink-dim
  value: "#e6e9ff", // --ink
  box: "#4a4f70", // --ink-faint
  shine: "#ffffff",
} as const;
const BLOCK_FILL_ALPHA = 0.3;
const GLOW_BLUR = 14;

interface BlockStyle {
  alpha: number;
  /** shadowBlur halo: only for the falling piece and the preview. */
  glow: boolean;
}

/** "idle" = no run started yet. */
type State = "idle" | "playing" | "gameover";
type Horizontal = "left" | "right";

export class CaidaEngine implements GameEngine<CaidaAction> {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GameCallbacks;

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
    this.draw();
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
    piece.y = gy;
    this.lockPiece();
  }

  private ghostY(piece: Piece) {
    let gy = piece.y;
    while (!collide(this.board, piece.shape, piece.x, gy + 1)) gy++;
    return gy;
  }

  private lockPiece() {
    this.merge();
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
    const { ctx } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    this.drawBoard();
    if (this.state === "idle") return;

    if (this.current) {
      const piece = this.current;
      this.drawShape(piece, BOARD_X, BOARD_Y, piece.x, this.ghostY(piece), { alpha: GHOST_ALPHA, glow: false });
      this.drawShape(piece, BOARD_X, BOARD_Y, piece.x, piece.y, { alpha: 1, glow: true });
    }
    this.drawPanels();
  }

  /** Grid, fixed blocks and frame. Fixed blocks have no glow: up to 200 blurred shapes per frame is too much for phones. */
  private drawBoard() {
    const { ctx } = this;
    const w = COLS * BLOCK;
    const h = ROWS * BLOCK;

    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK + 0.5, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK + 0.5, BOARD_Y + h);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK + 0.5);
      ctx.lineTo(BOARD_X + w, BOARD_Y + r * BLOCK + 0.5);
    }
    ctx.stroke();

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const cell = this.board[r][c];
        if (cell) this.drawBlock(BOARD_X + c * BLOCK, BOARD_Y + r * BLOCK, COLORS[cell], { alpha: 1, glow: false });
      }

    // Magenta frame with a faint outer line instead of a blur: the glow is kept for the moving pieces.
    ctx.strokeStyle = PALETTE.frame;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y + 1, w + 2, h - 2);
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1;
    ctx.strokeRect(BOARD_X - 5.5, BOARD_Y + 0.5, w + 11, h - 1);
    ctx.globalAlpha = 1;
  }

  /** Score, lives and level live in the platform HUD: the panels only show the next piece and the lines. */
  private drawPanels() {
    const { ctx } = this;
    const leftX = BOARD_X / 2;
    const rightX = BOARD_X + COLS * BLOCK + BOARD_X / 2;
    const box = 4 * BLOCK;
    const boxX = leftX - box / 2;
    const boxY = 104;

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.label;
    ctx.font = "14px monospace";
    ctx.fillText("SIGUIENTE", leftX, 84);
    ctx.fillText("LÍNEAS", rightX, 84);

    ctx.fillStyle = PALETTE.value;
    ctx.font = "bold 32px monospace";
    ctx.fillText(String(this.lines), rightX, 136);

    // The 4×4 preview box, with the next piece centered in it.
    ctx.strokeStyle = PALETTE.box;
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX - 10.5, boxY - 10.5, box + 21, box + 21);
    const shape = this.next.shape;
    const offX = boxX + ((4 - shape[0].length) * BLOCK) / 2;
    const offY = boxY + ((4 - shape.length) * BLOCK) / 2;
    this.drawShape(this.next, offX, offY, 0, 0, { alpha: 1, glow: true });
  }

  private drawShape(piece: Piece, originX: number, originY: number, col: number, row: number, style: BlockStyle) {
    piece.shape.forEach((cells, r) =>
      cells.forEach((cell, c) => {
        if (cell) this.drawBlock(originX + (col + c) * BLOCK, originY + (row + r) * BLOCK, COLORS[cell], style);
      }),
    );
  }

  /** Neon block: dim fill, full-color outline and a thin highlight, like the original's top shine. */
  private drawBlock(x: number, y: number, color: string, { alpha, glow }: BlockStyle) {
    const { ctx } = this;
    const inset = 3;
    const size = BLOCK - inset * 2;
    ctx.save();
    ctx.globalAlpha = alpha * BLOCK_FILL_ALPHA;
    ctx.fillStyle = color;
    ctx.fillRect(x + inset, y + inset, size, size);

    ctx.globalAlpha = alpha;
    if (glow) {
      ctx.shadowColor = color;
      // shadowBlur ignores the canvas transform, so it is scaled by the pixel ratio here.
      ctx.shadowBlur = GLOW_BLUR * (this.canvas.width / WIDTH);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + inset, y + inset, size, size);

    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * 0.5;
    ctx.fillStyle = PALETTE.shine;
    ctx.fillRect(x + inset + 3, y + inset + 3, size - 6, 2);
    ctx.restore();
  }
}
