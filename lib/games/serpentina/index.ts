import { SerpentinaEngine, type SerpentinaAction } from "@/lib/games/serpentina/engine";
import { SERPENTINA_SKINS } from "@/lib/games/serpentina/skins";
import type { GameModule } from "@/lib/games/types";

export type { SerpentinaAction };

export const serpentina: GameModule<SerpentinaAction> = {
  controls: [
    { action: "up", code: "ArrowUp", keyLabel: "↑", label: "SUBIR", touchLabel: "▲" },
    { action: "down", code: "ArrowDown", keyLabel: "↓", label: "BAJAR", touchLabel: "▼" },
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "IZQUIERDA", touchLabel: "◀" },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "DERECHA", touchLabel: "▶" },
  ],
  skins: SERPENTINA_SKINS,
  create: (canvas, callbacks) => new SerpentinaEngine(canvas, callbacks),
};
