import { z } from "zod";

/** Same limits as the CHECK constraints on public.scores (SPEC 06). */
export const SCORE_LIMITS = {
  name: { max: 10 },
  score: { max: 10_000_000 },
} as const;

/**
 * Score submitted from the game-over modal. The modal sends the name already in
 * uppercase, trimmed, and "INVITADO" when empty. The Server Action also checks
 * that gameId has a playable module (lib/games/registry.ts).
 */
export const scoreSchema = z.object({
  gameId: z.string(),
  playerName: z.string().regex(/^[A-Z0-9_ ]{1,10}$/).refine((n) => n === n.trim()),
  score: z.number().int().min(0).max(SCORE_LIMITS.score.max),
});

export type ScoreInput = z.infer<typeof scoreSchema>;
