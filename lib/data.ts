// Shared catalog types. The catalog itself lives in Supabase (see lib/catalog.ts).

export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type CategoryFilter = "TODOS" | Category;
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;
  title: string;
  short: string; // games.short_description
  long: string; // games.long_description
  cat: Category; // games.category
  cover: string;
  color: GameColor;
}

export interface GameStats {
  best: number; // 0 si no hay puntuaciones
  plays: number; // número de puntuaciones guardadas
}

export const CATS: CategoryFilter[] = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"];
