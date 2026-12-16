import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/player/coming-soon";
import { GamePlayer } from "@/components/player/game-player";
import { GAMES, getGame } from "@/lib/data";
import { getGameModule } from "@/lib/games/registry";

export async function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

export default async function PlayPage({ params }: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  return getGameModule(game.id) ? <GamePlayer game={game} /> : <ComingSoon game={game} />;
}
