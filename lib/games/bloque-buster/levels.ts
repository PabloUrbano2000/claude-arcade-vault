/**
 * The 5 levels of BLOQUE BUSTER, ported from references/started-games/04-arkanoid/levels.js
 * (SPEC 08). Same patterns, colors and speed multipliers as the original.
 */

/** Color keys of the original. COLORS.blocks (entities.ts) maps them to the palette. */
export type BlockColor = "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

export interface LevelBlock {
  col: number;
  row: number;
  color: BlockColor;
}

export interface Level {
  /** Multiplies the base ball velocity. */
  speed: number;
  blocks: LevelBlock[];
}

const COLS = 10;
const ROWS = 6;

/** Every cell of the 10×6 grid for which `color` returns a color. */
function grid(color: (col: number, row: number) => BlockColor | null): LevelBlock[] {
  const blocks: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const c = color(col, row);
      if (c) blocks.push({ col, row, color: c });
    }
  }
  return blocks;
}

const ROW_COLORS_1: BlockColor[] = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
const ROW_COLORS_2: BlockColor[] = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
const ROW_COLORS_4: BlockColor[] = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];

/** Level 2: first and last column of each row of the pyramid. */
const PYRAMID_START = [4, 3, 2, 1, 0, 0];
const PYRAMID_END = [5, 6, 7, 8, 9, 9];

/** Level 4: empty columns of each row. */
const GAPS_4 = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];

export const LEVELS: readonly Level[] = [
  // 1: full 10×6 grid (60 blocks)
  { speed: 1.0, blocks: grid((_, row) => ROW_COLORS_1[row]) },
  // 2: centered pyramid (40 blocks)
  {
    speed: 1.1,
    blocks: grid((col, row) => (col >= PYRAMID_START[row] && col <= PYRAMID_END[row] ? ROW_COLORS_2[row] : null)),
  },
  // 3: checkerboard (30 blocks)
  { speed: 1.21, blocks: grid((col, row) => ((col + row) % 2 === 0 ? (row < 3 ? "yellow" : "magenta") : null)) },
  // 4: rows with gaps (39 blocks)
  { speed: 1.33, blocks: grid((col, row) => (GAPS_4[row].includes(col) ? null : ROW_COLORS_4[row])) },
  // 5: frame and central cross (39 blocks)
  {
    speed: 1.46,
    blocks: grid((col, row) => {
      const isFrame = col === 0 || col === COLS - 1 || row === 0 || row === ROWS - 1;
      const isCross = col === 4 || row === 2;
      if (isFrame) return "cyan";
      return isCross ? "hotpink" : null;
    }),
  },
];
