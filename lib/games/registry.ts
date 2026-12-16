import { asteroides } from "@/lib/games/asteroides";
import { caida } from "@/lib/games/caida";
import type { GameModule } from "@/lib/games/types";

/** Playable games by Game.id (lib/data.ts). */
const MODULES: Partial<Record<string, GameModule>> = { asteroides, caida };

/** undefined = the game is not playable yet (PRÓXIMAMENTE). */
export function getGameModule(id: string): GameModule | undefined {
  return MODULES[id];
}
