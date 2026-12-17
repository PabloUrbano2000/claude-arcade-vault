import {
  COLORS,
  Fruit,
  GROWTH,
  HEIGHT,
  OPPOSITE,
  POINTS_PER_FRUIT,
  Snake,
  TURN_QUEUE,
  WIDTH,
  drawGrid,
  freeCells,
  sameCell,
  speedFor,
  type Direction,
} from "@/lib/games/serpentina/entities";
import { nextFruitKind } from "@/lib/games/serpentina/fruits";
import type { GameCallbacks, GameEngine, GameStats } from "@/lib/games/types";

/** Each action turns the snake towards its direction. */
export type SerpentinaAction = Direction;

const MAX_FRAME_TIME = 0.05;
const MAX_PIXEL_RATIO = 2;

/** "idle" = no run started yet. */
type State = "idle" | "playing" | "gameover";

export class SerpentinaEngine implements GameEngine<SerpentinaAction> {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GameCallbacks;

  private state: State = "idle";
  private snake = new Snake();
  /** null once the grid is full. */
  private fruit: Fruit | null = null;
  /** Turns waiting for the next steps, oldest first. */
  private turns: Direction[] = [];
  private fruitsEaten = 0;
  private score = 0;
  private lives = 1;
  /** Seconds not yet spent on steps. */
  private stepTimer = 0;

  private readonly held: Record<SerpentinaAction, boolean> = {
    up: false,
    down: false,
    left: false,
    right: false,
  };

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
    this.snake = new Snake();
    // A new run has no previous fruit: the first one is drawn among all 6.
    this.fruit = null;
    this.turns = [];
    this.fruitsEaten = 0;
    this.score = 0;
    this.lives = 1;
    this.stepTimer = 0;
    this.lastStats = null;
    this.state = "playing";
    this.spawnFruit();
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
    if (this.state !== "playing") return;
    this.gameOver();
    this.draw();
  }

  setInput(action: SerpentinaAction, pressed: boolean) {
    // One turn per press: holding an arrow does nothing more.
    if (pressed && !this.held[action] && this.state === "playing") this.queueTurn(action);
    this.held[action] = pressed;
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
    // The last frame shows where the run ended; nothing moves after it.
    if (this.state === "gameover") this.stopLoop();
  };

  // ── Update ────────────────────────────────────────────────────────────────

  /**
   * Ignores a turn that repeats or reverses the last queued direction (or the current one),
   * so two quick turns within one step never make the snake bite its neck.
   */
  private queueTurn(direction: Direction) {
    if (this.turns.length >= TURN_QUEUE) return;
    const last = this.turns.at(-1) ?? this.snake.direction;
    if (direction === last || direction === OPPOSITE[last]) return;
    this.turns.push(direction);
  }

  private update(dt: number) {
    this.fruit?.update(dt);
    this.stepTimer += dt;
    // Every step that fits in this frame, so the speed does not depend on the frame rate.
    while (this.state === "playing") {
      const interval = 1 / speedFor(this.fruitsEaten);
      if (this.stepTimer < interval) break;
      this.stepTimer -= interval;
      this.step();
    }
    this.emitStats();
  }

  private step() {
    const turn = this.turns.shift();
    if (turn) this.snake.direction = turn;

    const next = this.snake.nextHead();
    const eating = this.fruit !== null && sameCell(next, this.fruit.cell);
    if (this.snake.collides(next, this.snake.growing || eating)) {
      this.snake.crashed = true;
      this.gameOver();
      return;
    }

    if (eating) this.snake.grow(GROWTH);
    this.snake.advance(next);
    if (!eating) return;

    this.fruitsEaten++;
    this.score += POINTS_PER_FRUIT;
    this.spawnFruit();
    // No free cell left: the grid is full and the run is won.
    if (this.fruit === null) this.gameOver();
  }

  /** Cell uniform among the free cells, never on the snake; kind never the same as the last one. */
  private spawnFruit() {
    const free = freeCells(this.snake);
    const previous = this.fruit?.kind ?? null;
    this.fruit =
      free.length > 0 ? new Fruit(free[Math.floor(Math.random() * free.length)], nextFruitKind(previous)) : null;
  }

  private gameOver() {
    this.state = "gameover";
    this.lives = 0;
    this.emitStats();
    this.callbacks.onGameOver(this.score);
  }

  private emitStats() {
    const { score, lives, lastStats: last } = this;
    if (last && last.score === score && last.lives === lives) return;
    this.lastStats = { score, lives, level: 1 };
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
    if (this.state === "idle") {
      ctx.fillStyle = COLORS.background;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      return;
    }

    drawGrid(ctx);

    // Score, lives and level live in the platform HUD.
    this.fruit?.draw(ctx);
    this.snake.draw(ctx);
  }
}
