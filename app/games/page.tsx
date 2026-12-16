import { Library } from "@/components/library";
import { getGames, getGameStats } from "@/lib/catalog";

export default async function GamesPage() {
  const games = await getGames();
  // Not awaited: the cards stream the stats in, each behind its own <Suspense>.
  const stats = getGameStats();

  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>
      <Library games={games} stats={stats} />
    </div>
  );
}
