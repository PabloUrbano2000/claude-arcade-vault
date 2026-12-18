import { AsteroidesEngine, type AsteroidesAction } from "@/lib/games/asteroides/engine";
import { ASTEROIDES_SKINS } from "@/lib/games/asteroides/skins";
import type { GameModule } from "@/lib/games/types";

export type { AsteroidesAction };

export const asteroides: GameModule<AsteroidesAction> = {
  controls: [
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "ROTAR IZQUIERDA", touchLabel: "◀", touch: { dpad: "left" } },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "ROTAR DERECHA", touchLabel: "▶", touch: { dpad: "right" } },
    { action: "thrust", code: "ArrowUp", keyLabel: "↑", label: "PROPULSAR", touchLabel: "▲", touch: { dpad: "up" } },
    { action: "fire", code: "Space", keyLabel: "ESPACIO", label: "DISPARAR", touchLabel: "●", touch: { button: "bottom" } },
  ],
  // Rotating while thrusting needs a diagonal of the touch d-pad (SPEC 16).
  dpadDiagonals: true,
  skins: ASTEROIDES_SKINS,
  create: (canvas, callbacks) => new AsteroidesEngine(canvas, callbacks),
};
