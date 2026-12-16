import { BloqueBusterEngine, type BloqueBusterAction } from "@/lib/games/bloque-buster/engine";
import type { GameModule } from "@/lib/games/types";

export type { BloqueBusterAction };

export const bloqueBuster: GameModule<BloqueBusterAction> = {
  controls: [
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "MOVER IZQUIERDA", touchLabel: "◀" },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "MOVER DERECHA", touchLabel: "▶" },
  ],
  pointer: { keyLabel: "RATÓN", touchLabel: "DEDO", label: "MOVER PALA" },
  create: (canvas, callbacks) => new BloqueBusterEngine(canvas, callbacks),
};
