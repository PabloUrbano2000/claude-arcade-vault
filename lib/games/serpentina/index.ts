import { SerpentinaEngine, type SerpentinaAction } from "@/lib/games/serpentina/engine";
import { SERPENTINA_SKINS } from "@/lib/games/serpentina/skins";
import type { GameModule } from "@/lib/games/types";

export type { SerpentinaAction };

export const serpentina: GameModule<SerpentinaAction> = {
  controls: [
    { action: "up", code: "ArrowUp", keyLabel: "↑", label: "SUBIR", touchLabel: "▲", touch: { dpad: "up" } },
    { action: "down", code: "ArrowDown", keyLabel: "↓", label: "BAJAR", touchLabel: "▼", touch: { dpad: "down" } },
    { action: "left", code: "ArrowLeft", keyLabel: "←", label: "IZQUIERDA", touchLabel: "◀", touch: { dpad: "left" } },
    { action: "right", code: "ArrowRight", keyLabel: "→", label: "DERECHA", touchLabel: "▶", touch: { dpad: "right" } },
  ],
  skins: SERPENTINA_SKINS,
  create: (canvas, callbacks) => new SerpentinaEngine(canvas, callbacks),
};
