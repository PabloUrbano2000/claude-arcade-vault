import { asteroides } from "@/lib/games/asteroides";
import { bloqueBuster } from "@/lib/games/bloque-buster";
import { caida } from "@/lib/games/caida";
import { serpentina } from "@/lib/games/serpentina";
import type { GameModule } from "@/lib/games/types";

/** Playable games by Game.id (lib/data.ts). */
const MODULES: Partial<Record<string, GameModule>> = { asteroides, caida, "bloque-buster": bloqueBuster, serpentina };

/** undefined = the game is not playable yet (PRÓXIMAMENTE). */
export function getGameModule(id: string): GameModule | undefined {
  return MODULES[id];
}
