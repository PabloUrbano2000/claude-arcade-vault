import { useCallback, useSyncExternalStore } from "react";
import { readSkin, subscribeSkins, writeSkin } from "@/lib/games/skin-storage";
import { DEFAULT_SKIN, type GameSkins } from "@/lib/games/types";

// Server (and hydration) snapshot is always CLÁSICO to avoid mismatches, as in session-provider.tsx.
const getServerSkin = () => DEFAULT_SKIN;

/**
 * The skin chosen for a game and a function to choose another one (SPEC 11).
 * Without a game module (an id not in the registry), it is always CLÁSICO.
 */
export function useGameSkin(gameId: string, skins: GameSkins | undefined) {
  const getSkin = useCallback(() => (skins ? readSkin(gameId, skins) : DEFAULT_SKIN), [gameId, skins]);
  const skin = useSyncExternalStore(subscribeSkins, getSkin, getServerSkin);
  const chooseSkin = useCallback((next: string) => writeSkin(gameId, next), [gameId]);
  return [skin, chooseSkin] as const;
}
