import {
  Ball,
  Block,
  Explosion,
  HEIGHT,
  LIVES,
  PADDLE_CATCH_DEPTH,
  PADDLE_SPEED,
  POINTS_PER_BLOCK,
  Paddle,
  WIDTH,
  overlaps,
} from "@/lib/games/bloque-buster/entities";
import { LEVELS } from "@/lib/games/bloque-buster/levels";
import { PALETTES, paletteFor, type BloqueBusterPalette } from "@/lib/games/bloque-buster/skins";
import type { GameCallbacks, GameEngine, GameStats } from "@/lib/games/types";

export type BloqueBusterAction = "left" | "right";

const MAX_FRAME_TIME = 0.05;
/**
 * Each frame is simulated in steps of at most this many seconds. With a 50 ms frame the level 5
 * ball would move 22 units at once, as deep as the paddle's catch window, and could go through it.
 */
const MAX_STEP = 1 / 120;
const MAX_PIXEL_RATIO = 2;

/** "idle" = no run started yet: the start screen, which previews level 1 with the active skin. */
type State = "idle" | "playing" | "gameover";

export class BloqueBusterEngine implements GameEngine<BloqueBusterAction> {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GameCallbacks;

  /** Active skin (SPEC 11). Only drawing reads it. */
  private palette: BloqueBusterPalette = PALETTES.clasico;

  private state: State = "idle";
  private paddle = new Paddle();
  private ball = new Ball();
  private blocks: Block[] = [];
  private explosions: Explosion[] = [];

  private score = 0;
  private lives = LIVES;
  private level = 1;

  private readonly held: Record<BloqueBusterAction, boolean> = { left: false, right: false };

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
    // Preview for the start screen: level 1 with the paddle centered and the ball ready to serve.
    this.loadLevel(1);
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
    this.paddle = new Paddle();
    this.ball = new Ball();
    this.score = 0;
    this.lives = LIVES;
    this.lastStats = null;
    this.state = "playing";
    this.loadLevel(1);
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

  setInput(action: BloqueBusterAction, pressed: boolean) {
    this.held[action] = pressed;
  }

  /** x is a fraction of the canvas width. The paddle ignores the vertical position. */
  setPointer(x: number) {
    if (this.state === "playing") this.paddle.centerAt(x * WIDTH);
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
    // After the last explosion fades out there is nothing left to animate.
    if (this.state === "gameover" && this.explosions.length === 0) this.stopLoop();
  };

  // ── Update ────────────────────────────────────────────────────────────────

  private update(dt: number) {
    for (const e of this.explosions) e.update(dt);
    this.explosions = this.explosions.filter((e) => !e.done);
    this.paddle.update(dt);

    const steps = Math.ceil(dt / MAX_STEP);
    for (let i = 0; i < steps && this.state === "playing"; i++) this.step(dt / steps);

    if (this.state === "playing") {
      // The trail only draws: it follows the ball after physics and never feeds back into it.
      this.ball.trace(dt, this.palette.ballTrail?.time ?? 0);
      this.emitStats();
    }
  }

  /** One physics step, in the same order as update() in the original. */
  private step(dt: number) {
    const { paddle, ball } = this;

    if (this.held.left) paddle.move(-PADDLE_SPEED * dt);
    if (this.held.right) paddle.move(PADDLE_SPEED * dt);

    ball.update(dt);

    // Walls: left, right and top
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.w >= WIDTH) {
      ball.x = WIDTH - ball.w;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    // Paddle: only reverses vy, so the angle never changes (as the original)
    const bottom = ball.y + ball.h;
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      bottom >= paddle.y &&
      bottom <= paddle.y + PADDLE_CATCH_DEPTH
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
      paddle.hit(); // drawing only: the hit glow of NEÓN
    }

    // Blocks: one per step
    const hit = this.blocks.find((b) => b.alive && overlaps(ball, b));
    if (hit) {
      hit.alive = false;
      this.explosions.push(new Explosion(hit));
      this.score += POINTS_PER_BLOCK;
      ball.vy = -ball.vy;
      if (this.blocks.every((b) => !b.alive)) {
        if (this.level < LEVELS.length) this.loadLevel(this.level + 1);
        else this.gameOver();
        return;
      }
    }

    // Ball lost
    if (ball.y > HEIGHT) {
      this.lives--;
      if (this.lives <= 0) {
        this.lives = 0;
        this.gameOver();
      } else {
        ball.serve(paddle, LEVELS[this.level - 1].speed);
      }
    }
  }

  /** New blocks and the ball back on the paddle. The paddle stays where it is. */
  private loadLevel(n: number) {
    const level = LEVELS[n - 1];
    this.level = n;
    this.blocks = level.blocks.map((b) => new Block(b.col, b.row, b.color));
    this.explosions = [];
    this.ball.serve(this.paddle, level.speed);
  }

  /** Last life lost, level 5 cleared or FIN. The HUD gets the final score before the modal opens. */
  private gameOver() {
    this.state = "gameover";
    this.emitStats();
    this.callbacks.onGameOver(this.score);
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

    // Score, lives and level live in the platform HUD.
    for (const b of this.blocks) if (b.alive) b.draw(ctx, palette);
    for (const e of this.explosions) e.draw(ctx, palette);
    this.paddle.draw(ctx, palette);
    this.ball.draw(ctx, palette);
  }
}
