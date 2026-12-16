import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/player/coming-soon";
import { GamePlayer } from "@/components/player/game-player";
import { getGame, getGames } from "@/lib/catalog";
import { getGameModule } from "@/lib/games/registry";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

export default async function PlayPage({ params }: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return getGameModule(game.id) ? <GamePlayer game={game} /> : <ComingSoon game={game} />;
}
