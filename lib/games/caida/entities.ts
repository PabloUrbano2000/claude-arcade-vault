/**
 * CASCADA entities, ported from references/started-games/03-tetris/game.js (SPEC 07).
 * Board size, pieces, kicks, points and drop speed are the original values. The colors live in
 * skins.ts (SPEC 14): nothing here reads a palette.
 */

/** Size of the play field in game units. CSS decides the visible size. */
export const WIDTH = 800;
export const HEIGHT = 600;

export const COLS = 10;
export const ROWS = 20;
/** Size of a cell in game units. */
export const BLOCK = 30;

/** The 300×600 board, centered in the 800×600 field without scaling. */
export const BOARD_X = (WIDTH - COLS * BLOCK) / 2; // 250
export const BOARD_Y = 0;

/** 0 = empty cell; 1–8 = the piece type that filled it. */
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type Cell = 0 | PieceType;
export type Shape = Cell[][];
export type Board = Cell[][];

export interface Piece {
  type: PieceType;
  shape: Shape;
  /** Column and row of the shape's top-left corner on the board. */
  x: number;
  y: number;
}

/** Indexed by PieceType. The nut ("tuerca") is the original's own eighth piece. */
export const PIECES: Record<PieceType, Shape> = {
  1: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  2: [[2, 2], [2, 2]], // O
  3: [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  4: [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  5: [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  6: [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  7: [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
  8: [[8, 8, 8], [8, 0, 8], [8, 8, 8]], // Nut
};

/** Points for clearing 0–4 lines at once, multiplied by the level. */
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
/** Columns tried, in order, when a rotation collides. */
export const KICKS = [0, -1, 1, -2, 2] as const;
export const SOFT_DROP_POINTS = 1; // per row
export const HARD_DROP_POINTS = 2; // per row travelled

/** Gravity interval in seconds: max(100, 1000 − (level − 1) × 90) ms. */
export const dropInterval = (level: number) => Math.max(100, 1000 - (level - 1) * 90) / 1000;
export const levelFor = (lines: number) => Math.floor(lines / 10) + 1;

export const createBoard = (): Board => Array.from({ length: ROWS }, () => new Array<Cell>(COLS).fill(0));

/** Uniform draw among the 8 pieces, spawned centered on the top row. */
export function randomPiece(): Piece {
  const type = (Math.floor(Math.random() * 8) + 1) as PieceType;
  const shape = PIECES[type].map((row) => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

/** Clockwise rotation: transpose and reverse the rows. */
export function rotateCW(shape: Shape): Shape {
  const rows = shape.length;
  const cols = shape[0].length;
  const result: Shape = Array.from({ length: cols }, () => new Array<Cell>(rows).fill(0));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

/** True if the shape at (ox, oy) leaves the board or overlaps a fixed block. Rows above the top are free. */
export function collide(board: Board, shape: Shape, ox: number, oy: number): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

/** Lowest row the piece can fall to from where it is: where its ghost is drawn and a hard drop lands. */
export function landingRow(board: Board, piece: Piece): number {
  let row = piece.y;
  while (!collide(board, piece.shape, piece.x, row + 1)) row++;
  return row;
}

/** Rows with no empty cell, top to bottom. Read only: clearing them is the engine's job. */
export function fullRows(board: Board): number[] {
  return board.flatMap((cells, row) => (cells.every((v) => v !== 0) ? [row] : []));
}
