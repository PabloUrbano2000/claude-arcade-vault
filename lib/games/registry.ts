import { asteroides } from "@/lib/games/asteroides";
import type { GameModule } from "@/lib/games/types";

/** Playable games by Game.id (lib/data.ts). */
const MODULES: Partial<Record<string, GameModule>> = { asteroides };

/** undefined = the game is not playable yet (PRÓXIMAMENTE). */
export function getGameModule(id: string): GameModule | undefined {
  return MODULES[id];
}
