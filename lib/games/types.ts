/**
 * Contract between the player (components/player) and each game (SPEC 05).
 * Games know nothing about React, the keyboard or the page: the player translates
 * keys and touch buttons into setInput(), and the pointer into setPointer() when the
 * game declares it, and renders the stats it receives.
 */

export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameCallbacks {
  /** Called only when a value changes, not on every frame. */
  onStats: (stats: GameStats) => void;
  /** Called exactly once per run. */
  onGameOver: (finalScore: number) => void;
}

export interface GameEngine<Action extends string = string> {
  /** Starts a new run from scratch. Also used to restart. */
  start(): void;
  pause(): void;
  resume(): void;
  /** Ends the current run (FIN button) and triggers onGameOver. */
  finish(): void;
  setInput(action: Action, pressed: boolean): void;
  /** Cancels the loop. The instance must not be used afterwards. */
  destroy(): void;
  /**
   * Optional (SPEC 08). Pointer position over the CRT as a fraction of the canvas,
   * 0–1 on each axis. Not clamped: the engine clamps it. Only called while playing.
   */
  setPointer?(x: number, y: number): void;
}

export interface GameControl<Action extends string = string> {
  action: Action;
  /** KeyboardEvent.code */
  code: string;
  /** Key as shown to the player, e.g. "←" */
  keyLabel: string;
  /** What it does, e.g. "ROTAR" */
  label: string;
  /** Symbol on the touch button */
  touchLabel: string;
}

/** How the start screen describes the pointer input, e.g. "RATÓN" · "MOVER PALA". */
export interface GamePointer {
  /** Shown with a mouse, e.g. "RATÓN" */
  keyLabel: string;
  /** Shown on touch screens, e.g. "DEDO" */
  touchLabel: string;
  /** What it does, e.g. "MOVER PALA" */
  label: string;
}

export interface GameModule<Action extends string = string> {
  controls: GameControl<Action>[];
  /** Optional (SPEC 08). Declares that the game reads the pointer over the CRT. */
  pointer?: GamePointer;
  create(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameEngine<Action>;
}
