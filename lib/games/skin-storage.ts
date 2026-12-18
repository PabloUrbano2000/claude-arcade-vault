/**
 * The skin chosen for each game, in localStorage under `av_skin:<gameId>` (SPEC 11). Client
 * only; read through useSyncExternalStore (components/player/use-game-skin.ts), like
 * lib/session.ts. A missing value, or one the game does not have, means CLÁSICO.
 */

import { DEFAULT_SKIN, type GameSkins } from "@/lib/games/types";

const KEY_PREFIX = "av_skin:";

const listeners = new Set<() => void>();

/** Choices made while localStorage is unavailable (private mode, quota): kept until the page is left. */
const fallback = new Map<string, string>();

const keyFor = (gameId: string) => KEY_PREFIX + gameId;

/** The stored skin if the game has it; CLÁSICO otherwise. Returns a string, so the snapshot is stable. */
export function readSkin(gameId: string, skins: GameSkins): string {
  let raw = fallback.get(gameId) ?? null;
  if (raw === null) {
    try {
      raw = localStorage.getItem(keyFor(gameId));
    } catch {
      raw = null;
    }
  }
  return raw !== null && Object.hasOwn(skins, raw) ? raw : DEFAULT_SKIN;
}

export function writeSkin(gameId: string, skin: string): void {
  try {
    localStorage.setItem(keyFor(gameId), skin);
    fallback.delete(gameId);
  } catch {
    fallback.set(gameId, skin);
  }
  listeners.forEach((l) => l());
}

/** Notifies on every write here and on changes made in other tabs. */
export function subscribeSkins(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    // key is null when the whole storage is cleared.
    if (e.key === null || e.key.startsWith(KEY_PREFIX)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
