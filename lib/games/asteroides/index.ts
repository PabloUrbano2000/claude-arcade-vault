import { AsteroidesEngine, type AsteroidesAction } from "@/lib/games/asteroides/engine";
import { ASTEROIDES_SKINS } from "@/lib/games/asteroides/skins";
import type { GameModule } from "@/lib/games/types";

export type { AsteroidesAction };

export const asteroides: GameModule<AsteroidesAction> = {
  controls: [
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "ROTAR IZQUIERDA", touchLabel: "⟲" },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "ROTAR DERECHA", touchLabel: "⟳" },
    { action: "thrust", code: "ArrowUp", keyLabel: "↑", label: "PROPULSAR", touchLabel: "▲" },
    { action: "fire", code: "Space", keyLabel: "ESPACIO", label: "DISPARAR", touchLabel: "●" },
  ],
  skins: ASTEROIDES_SKINS,
  create: (canvas, callbacks) => new AsteroidesEngine(canvas, callbacks),
};
