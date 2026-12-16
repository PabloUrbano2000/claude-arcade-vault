"use server";

import { getGameModule } from "@/lib/games/registry";
import { scoreSchema } from "@/lib/score-schema";
import { createClient } from "@/lib/supabase/server";

export type SaveScoreResult = { ok: true } | { ok: false; error: "invalid" | "unavailable" };

/**
 * Saves a finished run to public.scores (SPEC 06).
 * Order: Zod validation → playable game → insert without user_id.
 * Never throws and never returns Supabase's message: the cause only goes to the server log.
 */
export async function saveScore(input: unknown): Promise<SaveScoreResult> {
  const parsed = scoreSchema.safeParse(input);
  if (!parsed.success || !getGameModule(parsed.data.gameId)) {
    return { ok: false, error: "invalid" };
  }
  const { gameId, playerName, score } = parsed.data;

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: playerName, score });
    if (error) {
      console.error("[scores] Insert failed:", error.code, error.message);
      return { ok: false, error: "unavailable" };
    }
  } catch (err) {
    console.error("[scores] Unexpected error saving score:", err);
    return { ok: false, error: "unavailable" };
  }

  return { ok: true };
}
