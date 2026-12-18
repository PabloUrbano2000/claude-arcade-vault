import { CaidaEngine, type CaidaAction } from "@/lib/games/caida/engine";
import { CAIDA_SKINS } from "@/lib/games/caida/skins";
import type { GameModule } from "@/lib/games/types";

export type { CaidaAction };

export const caida: GameModule<CaidaAction> = {
  controls: [
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "MOVER IZQUIERDA", touchLabel: "◀" },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "MOVER DERECHA", touchLabel: "▶" },
    { action: "rotate", code: "ArrowUp", keyLabel: "↑", label: "ROTAR", touchLabel: "⟳" },
    { action: "down", code: "ArrowDown", keyLabel: "↓", label: "BAJAR", touchLabel: "▼" },
    { action: "drop", code: "Space", keyLabel: "ESPACIO", label: "CAÍDA", touchLabel: "⤓" },
  ],
  skins: CAIDA_SKINS,
  create: (canvas, callbacks) => new CaidaEngine(canvas, callbacks),
};
