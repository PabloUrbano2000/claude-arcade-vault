import {
  Asteroid,
  Bullet,
  HEIGHT,
  Particle,
  POINTS,
  POWERUP_DURATION,
  PowerUp,
  Ship,
  Shockwave,
  WIDTH,
  dist,
  rand,
} from "@/lib/games/asteroides/entities";
import { drawPreview } from "@/lib/games/asteroides/preview";
import { PALETTES, paletteFor, type AsteroidesPalette, type SparkSource } from "@/lib/games/asteroides/skins";
import type { GameCallbacks, GameEngine, GameStats } from "@/lib/games/types";

export type AsteroidesAction = "left" | "right" | "thrust" | "fire";

const POWERUP_DROP_CHANCE = 0.15;
/** The power-up of each level drops at this kill at the latest. */
const POWERUP_GUARANTEED_KILL = 5;
const RESPAWN_DELAY = 2;
const MAX_FRAME_TIME = 0.05;
const MAX_PIXEL_RATIO = 2;

/** "dead" = waiting to respawn; "idle" = no run started yet: the start screen, which previews the active skin. */
type State = "idle" | "playing" | "dead" | "gameover";

export class AsteroidesEngine implements GameEngine<AsteroidesAction> {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GameCallbacks;

  /** Active skin (SPEC 13). Only drawing reads it. */
  private palette: AsteroidesPalette = PALETTES.clasico;

  private state: State = "idle";
  private ship = new Ship();
  private bullets: Bullet[] = [];
  private asteroids: Asteroid[] = [];
  private particles: Particle[] = [];
  /** Explosion rings of NEÓN. Drawing only: no rule of the game reads them. */
  private rings: Shockwave[] = [];
  private powerUps: PowerUp[] = [];

  private score = 0;
  private lives = 3;
  private level = 1;
  private respawnTimer = 0;
  private powerUpSpawned = false;
  private killsThisLevel = 0;

  private readonly held: Record<AsteroidesAction, boolean> = {
    left: false,
    right: false,
    thrust: false,
    fire: false,
  };
  /** Set on each press, not while held: one shot per press. */
  private firePressed = false;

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
    this.ship = new Ship();
    this.bullets = [];
    this.particles = [];
    this.rings = [];
    this.asteroids = [];
    this.powerUps = [];
    this.powerUpSpawned = false;
    this.killsThisLevel = 0;
    this.firePressed = false;
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.lastStats = null;
    this.state = "playing";
    this.spawnAsteroids(4);
    this.emitStats();
    this.startLoop();
  }

  pause() {
    this.stopLoop();
  }

  resume() {
    if (this.state === "playing" || this.state === "dead") this.startLoop();
  }

  finish() {
    if (this.state === "playing" || this.state === "dead") this.gameOver();
  }

  setInput(action: AsteroidesAction, pressed: boolean) {
    if (action === "fire" && pressed && !this.held.fire) this.firePressed = true;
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
    // After the last explosion fades out there is nothing left to animate.
    if (this.state === "gameover" && this.particles.length === 0 && this.rings.length === 0) this.stopLoop();
  };

  // ── Update ────────────────────────────────────────────────────────────────

  private update(dt: number) {
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => !p.dead);
    for (const r of this.rings) r.update(dt);
    this.rings = this.rings.filter((r) => !r.done);
    if (this.state === "gameover") return;

    for (const a of this.asteroids) a.update(dt);
    if (this.state === "dead") {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.state = "playing";
        this.ship.reset();
      }
      return;
    }

    if (this.firePressed) {
      this.firePressed = false;
      this.bullets.push(...this.ship.tryShoot());
    }

    this.ship.update(dt, this.held);
    for (const b of this.bullets) b.update(dt);
    for (const p of this.powerUps) p.update(dt);

    this.collectPowerUps();
    this.hitAsteroids();
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.powerUps = this.powerUps.filter((p) => !p.dead);

    // 0.82: the collision forgives the gaps of the irregular outline
    const crashed =
      this.ship.invincible <= 0 &&
      this.asteroids.some((a) => dist(this.ship, a) < this.ship.radius + a.radius * 0.82);
    if (crashed) this.killShip();
    else if (this.asteroids.length === 0) this.nextLevel();

    this.emitStats();
  }

  private collectPowerUps() {
    for (const p of this.powerUps) {
      if (!p.dead && dist(this.ship, p) < this.ship.radius + p.radius) {
        p.dead = true;
        this.ship.tripleShot = POWERUP_DURATION;
      }
    }
  }

  private hitAsteroids() {
    const fragments: Asteroid[] = [];
    for (const b of this.bullets) {
      for (const a of this.asteroids) {
        if (a.dead || b.dead || dist(b, a) >= a.radius) continue;
        b.dead = true;
        a.dead = true;
        this.score += POINTS[a.size];
        this.explode(a.x, a.y, a.size * 5, "asteroid", a.radius);
        fragments.push(...a.split());
        this.maybeDropPowerUp(a);
      }
    }
    this.asteroids = this.asteroids.filter((a) => !a.dead).concat(fragments);
  }

  /** At most one power-up per level. */
  private maybeDropPowerUp(a: Asteroid) {
    if (this.powerUpSpawned) return;
    this.killsThisLevel++;
    if (this.killsThisLevel >= POWERUP_GUARANTEED_KILL || Math.random() < POWERUP_DROP_CHANCE) {
      this.powerUps.push(new PowerUp(a.x, a.y));
      this.powerUpSpawned = true;
    }
  }

  private killShip() {
    this.explode(this.ship.x, this.ship.y, 14, "ship", this.ship.radius);
    this.ship.dead = true;
    this.lives--;
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      this.state = "dead";
      this.respawnTimer = RESPAWN_DELAY;
    }
  }

  private gameOver() {
    this.state = "gameover";
    this.emitStats();
    this.callbacks.onGameOver(this.score);
  }

  private nextLevel() {
    this.level++;
    this.bullets = [];
    this.particles = [];
    this.rings = [];
    this.powerUps = [];
    this.powerUpSpawned = false;
    this.killsThisLevel = 0;
    this.ship.reset();
    this.spawnAsteroids(3 + this.level);
  }

  private spawnAsteroids(count: number) {
    const SAFE_DIST = 130; // Never on top of the ship, which starts at the center
    const center = { x: WIDTH / 2, y: HEIGHT / 2 };
    for (let i = 0; i < count; i++) {
      let spot: { x: number; y: number };
      do {
        spot = { x: rand(0, WIDTH), y: rand(0, HEIGHT) };
      } while (dist(spot, center) < SAFE_DIST);
      this.asteroids.push(new Asteroid(spot.x, spot.y, 3));
    }
  }

  /**
   * Drawing only: sparks in the tones of what exploded and, with palette.shockwave, a ring of its
   * radius. No rule of the game reads them. The ring draws no random numbers.
   */
  private explode(x: number, y: number, count: number, source: SparkSource, radius: number) {
    for (let i = 0; i < count; i++) this.particles.push(new Particle(x, y, source));
    const style = this.palette.shockwave;
    if (style) this.rings.push(new Shockwave(x, y, radius, source, style.time));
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
    if (this.state === "idle") {
      drawPreview(ctx, palette);
      return;
    }

    for (const p of this.particles) p.draw(ctx, palette);
    for (const r of this.rings) r.draw(ctx, palette);
    for (const a of this.asteroids) a.draw(ctx, palette);
    for (const p of this.powerUps) p.draw(ctx, palette);
    for (const b of this.bullets) b.draw(ctx, palette);
    this.ship.draw(ctx, palette);

    // Score, lives and level live in the platform HUD.
    if (this.ship.tripleShot > 0) {
      ctx.fillStyle = palette.powerUp;
      ctx.font = "15px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(`3x  ${this.ship.tripleShot.toFixed(1)}s`, 24, 36);
    }
  }
}
