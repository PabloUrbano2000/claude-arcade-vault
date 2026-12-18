/**
 * NEÓN's light effects (SPEC 14): the trail of a hard drop and the flash of completed lines.
 * Drawing state only: no rule of the game reads it. It advances with dt, starts empty in every run
 * and only records while the active palette has the effect, so CLÁSICO and RETRO never use it.
 */

import { BLOCK, BOARD_X, BOARD_Y, COLS, type Piece, type PieceType } from "@/lib/games/caida/entities";
import type { CaidaPalette } from "@/lib/games/caida/skins";

/** A trail is as wide as a block's fill: 3 units in from each side of its column. */
const TRAIL_INSET = 3;

interface Trail {
  col: number;
  /** Board rows of the column's top cell before and after the drop. */
  from: number;
  to: number;
  type: PieceType;
  age: number;
  life: number;
}

interface Flash {
  row: number;
  age: number;
  life: number;
}

export class Afterglow {
  private trails: Trail[] = [];
  private flashes: Flash[] = [];

  /** A hard drop from where the piece is to `toRow`: one trail per column, above where it lands. */
  drop(piece: Piece, toRow: number, life: number) {
    if (toRow <= piece.y) return;
    for (let c = 0; c < piece.shape[0].length; c++) {
      const top = piece.shape.findIndex((cells) => cells[c] !== 0);
      if (top < 0) continue;
      this.trails.push({ col: piece.x + c, from: piece.y + top, to: toRow + top, type: piece.type, age: 0, life });
    }
  }

  /** Board rows that are about to be cleared. */
  flash(rows: number[], life: number) {
    for (const row of rows) this.flashes.push({ row, age: 0, life });
  }

  update(dt: number) {
    if (this.trails.length > 0) {
      for (const t of this.trails) t.age += dt;
      this.trails = this.trails.filter((t) => t.age < t.life);
    }
    if (this.flashes.length > 0) {
      for (const f of this.flashes) f.age += dt;
      this.flashes = this.flashes.filter((f) => f.age < f.life);
    }
  }

  reset() {
    this.trails = [];
    this.flashes = [];
  }

  /**
   * Under the fixed blocks: a gradient over each column, from where the piece was to the top of
   * where it landed. Those cells were empty when it fell, so a trail never covers a block.
   */
  drawTrails(ctx: CanvasRenderingContext2D, palette: CaidaPalette) {
    const trail = palette.dropTrail;
    if (!trail || this.trails.length === 0) return;
    ctx.save();
    for (const t of this.trails) {
      const top = BOARD_Y + t.from * BLOCK;
      const bottom = BOARD_Y + t.to * BLOCK + TRAIL_INSET;
      const gradient = ctx.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, trail.from);
      gradient.addColorStop(1, palette.pieces[t.type].stroke);
      ctx.globalAlpha = trail.alpha * (1 - t.age / t.life);
      ctx.fillStyle = gradient;
      ctx.fillRect(BOARD_X + t.col * BLOCK + TRAIL_INSET, top, BLOCK - TRAIL_INSET * 2, bottom - top);
    }
    ctx.restore();
  }

  /** Over the fixed blocks and under the falling piece: each cleared row, fading and narrowing to its center. */
  drawFlashes(ctx: CanvasRenderingContext2D, palette: CaidaPalette) {
    const flash = palette.lineFlash;
    if (!flash || this.flashes.length === 0) return;
    ctx.save();
    ctx.fillStyle = flash.color;
    for (const f of this.flashes) {
      const left = 1 - f.age / f.life;
      const height = BLOCK * left;
      ctx.globalAlpha = flash.alpha * left;
      ctx.fillRect(BOARD_X, BOARD_Y + f.row * BLOCK + (BLOCK - height) / 2, COLS * BLOCK, height);
    }
    ctx.restore();
  }
}
