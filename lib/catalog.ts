import "server-only";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import type { Category, Game, GameColor, GameStats } from "@/lib/data";
import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

export interface LeaderboardRow {
  rank: number; // 1, 2, 3… calculado en la app
  name: string; // player_name
  score: number;
  date: string; // "dd/mm/yyyy"
}

/** Logs the real cause on the server and throws a generic error (never Supabase's message). */
function fail(what: string, cause: unknown): never {
  console.error(`[catalog] ${what} failed:`, cause);
  throw new Error(`No se pudo cargar ${what}.`);
}

function toGame(row: Tables<"games">): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short_description,
    long: row.long_description,
    cat: row.category as Category, // guarded by a CHECK constraint
    cover: row.cover,
    color: row.color as GameColor, // guarded by a CHECK constraint
  };
}

const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/** Runs a Supabase query; network failures and query errors both end in fail(). */
async function run<T>(what: string, query: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  let res: { data: T | null; error: unknown };
  try {
    res = await query();
  } catch (e) {
    fail(what, e);
  }
  if (res.error) fail(what, res.error);
  return res.data as T;
}

/** "use cache". Ordered by position. Throws if Supabase fails. */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheLife("hours");

  const rows = await run("el catálogo", () =>
    createPublicClient().from("games").select("*").order("position"),
  );
  return (rows ?? []).map(toGame);
}

/** "use cache". undefined if the id does not exist. */
export async function getGame(id: string): Promise<Game | undefined> {
  "use cache";
  cacheLife("hours");

  const games = await getGames();
  return games.find((g) => g.id === id);
}

/** Dynamic, deduplicated per request with React cache(). Games without scores have no key. */
export const getGameStats = cache(async (): Promise<Record<string, GameStats>> => {
  await connection();

  const supabase = await createClient();
  const rows = await run("las estadísticas", () =>
    supabase.from("game_stats").select("game_id, best, plays"),
  );

  const stats: Record<string, GameStats> = {};
  for (const row of rows ?? []) {
    if (!row.game_id) continue;
    stats[row.game_id] = { best: row.best ?? 0, plays: row.plays ?? 0 };
  }
  return stats;
});

/** Dynamic. Ordered by score desc and created_at asc (an earlier tie ranks first). */
export async function getLeaderboard(gameId: string, limit: number): Promise<LeaderboardRow[]> {
  await connection();

  const supabase = await createClient();
  const rows = await run("el leaderboard", () =>
    supabase
      .from("leaderboard")
      .select("player_name, score, created_at")
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(limit),
  );

  return (rows ?? []).map((row, i) => ({
    rank: i + 1,
    name: row.player_name ?? "",
    score: row.score ?? 0,
    date: row.created_at ? dateFormat.format(new Date(row.created_at)) : "",
  }));
}
