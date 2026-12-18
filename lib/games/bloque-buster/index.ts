import { BloqueBusterEngine, type BloqueBusterAction } from "@/lib/games/bloque-buster/engine";
import { BLOQUE_BUSTER_SKINS } from "@/lib/games/bloque-buster/skins";
import type { GameModule } from "@/lib/games/types";

export type { BloqueBusterAction };

export const bloqueBuster: GameModule<BloqueBusterAction> = {
  controls: [
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "MOVER IZQUIERDA", touchLabel: "◀", touch: { dpad: "left" } },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "MOVER DERECHA", touchLabel: "▶", touch: { dpad: "right" } },
  ],
  pointer: { keyLabel: "RATÓN", touchLabel: "DEDO", label: "MOVER PALA" },
  skins: BLOQUE_BUSTER_SKINS,
  create: (canvas, callbacks) => new BloqueBusterEngine(canvas, callbacks),
};
