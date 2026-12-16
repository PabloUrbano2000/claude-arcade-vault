// Simulated session backed by localStorage (client only). Scores live in Supabase (SPEC 06).

export interface User {
  name: string;
}

const USER_KEY = "av_user";

const listeners = new Set<() => void>();

// Cache keeps the snapshot referentially stable for useSyncExternalStore.
let cachedRaw: string | null | undefined;
let cachedUser: User | null = null;

export function readUser(): User | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(USER_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cachedUser;
  cachedRaw = raw;
  try {
    cachedUser = raw ? (JSON.parse(raw) as User | null) : null;
  } catch {
    cachedUser = null;
  }
  return cachedUser;
}

export function writeUser(user: User | null): void {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // Storage unavailable (private mode, quota): the session is just not persisted.
  }
  listeners.forEach((l) => l());
}

export function subscribeUser(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === USER_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
