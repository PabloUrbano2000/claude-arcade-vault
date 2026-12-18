/**
 * Contract between the player (components/player) and each game (SPEC 05).
 * Games know nothing about React, the keyboard or the page: the player translates
 * keys and touch buttons into setInput(), and the pointer into setPointer() when the
 * game declares it, and renders the stats it receives.
 */

/**
 * Skins every game must have (SPEC 11). A skin only changes how the canvas is drawn: never
 * collision sizes, speeds, timings, randomness, scoring, lives, levels or controls.
 */
export type RequiredSkinId = "clasico" | "neon" | "retro";

/** The default skin: today's look of the game. */
export const DEFAULT_SKIN: RequiredSkinId = "clasico";

/**
 * Skin id → name on screen, in the selector's order. Leaving out one of the three required
 * skins does not compile; a game may add more.
 */
export type GameSkins = Readonly<Record<RequiredSkinId, string>> & Readonly<Record<string, string>>;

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
  /**
   * SPEC 11, required since SPEC 15. Switches the look without recreating the engine, and
   * redraws at once if the loop is stopped. An id the game does not have means CLÁSICO.
   * Only called on the start screen.
   */
  setSkin(skin: string): void;
}

/** Arm of the touch d-pad (SPEC 16). */
export type DpadArm = "up" | "down" | "left" | "right";

/**
 * Slot of the touch button diamond (SPEC 16). bottom is the main action, then right, left
 * and top, like the face buttons of a gamepad.
 */
export type ButtonSlot = "bottom" | "right" | "left" | "top";

/** Where a control sits on the touch gamepad (SPEC 16). */
export type TouchPlace = { dpad: DpadArm } | { button: ButtonSlot };

export interface GameControl<Action extends string = string> {
  action: Action;
  /** KeyboardEvent.code */
  code: string;
  /** Key as shown to the player, e.g. "←" */
  keyLabel: string;
  /** What it does, e.g. "ROTAR" */
  label: string;
  /** Symbol on its touch button and in the start screen's list. On the d-pad, the arrow of its arm. */
  touchLabel: string;
  /** SPEC 16. Where it goes on the touch gamepad. Each place is used by one control only. */
  touch: TouchPlace;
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
  /**
   * Optional (SPEC 16). In its corners the touch d-pad presses both arms (diagonals).
   * Without it, only the dominant arm.
   */
  dpadDiagonals?: boolean;
  /** SPEC 11, required since SPEC 15: the three required skins, and maybe more. */
  skins: GameSkins;
  create(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameEngine<Action>;
}
