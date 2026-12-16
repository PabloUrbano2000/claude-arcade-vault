import Link from "next/link";
import { Suspense } from "react";
import { LeaderboardEmpty } from "@/components/leaderboard-empty";
import { getGames, getLeaderboard, type LeaderboardRow } from "@/lib/catalog";
import type { Game } from "@/lib/data";

const RANK_CLASS = [" top1", " top2", " top3"];
const pad = (n: number) => String(n).padStart(2, "0");

/** One tab per game. `activeId` null = no tab marked yet (static shell). */
function HallTabs({ games, activeId }: { games: Game[]; activeId: string | null }) {
  return (
    <nav className="hall-tabs" aria-label="Juegos">
      {games.map((g) => (
        <Link
          key={g.id}
          href={`/salon-de-la-fama?juego=${g.id}`}
          className={"chip" + (g.id === activeId ? " active" : "")}
          aria-current={g.id === activeId ? "page" : undefined}
          scroll={false}
        >
          {g.title}
        </Link>
      ))}
    </nav>
  );
}

function PodiumSlot({ row, place }: { row: LeaderboardRow | undefined; place: 1 | 2 | 3 }) {
  const tone = place === 1 ? "gold" : place === 2 ? "silver" : "bronze";
  return (
    <div className={`podium-slot ${tone}` + (row ? "" : " empty")}>
      {place === 1 && <div className="pixel podium-champion">CAMPEÓN</div>}
      <div className="rank-num">{pad(place)}</div>
      <div className="name">{row ? row.name : "---"}</div>
      {row && (
        <>
          <div className="score">{row.score.toLocaleString("es-ES")}</div>
          <div className="date">{row.date}</div>
        </>
      )}
    </div>
  );
}

/** Podium and top 12 of one game, read at request time. */
async function HallRanking({ game }: { game: Game }) {
  const rows = await getLeaderboard(game.id, 12);

  return (
    <>
      <div className="podium">
        <PodiumSlot row={rows[1]} place={2} />
        <PodiumSlot row={rows[0]} place={1} />
        <PodiumSlot row={rows[2]} place={3} />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.length === 0 ? (
          <LeaderboardEmpty gameId={game.id} />
        ) : (
          rows.map((r, i) => (
            <div key={r.name} className={"tr" + (RANK_CLASS[i] ?? "")} style={{ animationDelay: `${i * 50}ms` }}>
              <div className="rk">#{pad(r.rank)}</div>
              <div className="pl">{r.name}</div>
              <div className="sc">{r.score.toLocaleString("es-ES")}</div>
              <div className="dt">{r.date}</div>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function RankingLoading() {
  return (
    <div className="hall-loading" aria-busy="true">
      <div className="pixel">CARGANDO PUNTUACIONES<span className="blink">_</span></div>
    </div>
  );
}

/** Resolves ?juego= (request-time data). Unknown or missing id falls back to the first game. */
async function HallBoard({ games, searchParams }: { games: Game[]; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { juego } = await searchParams;
  const wanted = Array.isArray(juego) ? juego[0] : juego;
  const game = games.find((g) => g.id === wanted) ?? games[0];

  return (
    <>
      <HallTabs games={games} activeId={game.id} />
      <Suspense key={game.id} fallback={<RankingLoading />}>
        <HallRanking game={game} />
      </Suspense>
    </>
  );
}

export default async function HallOfFamePage({ searchParams }: PageProps<"/salon-de-la-fama">) {
  const games = await getGames();

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <Suspense
        fallback={
          <>
            <HallTabs games={games} activeId={null} />
            <RankingLoading />
          </>
        }
      >
        <HallBoard games={games} searchParams={searchParams} />
      </Suspense>

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/games" className="btn lg">
          VOLVER AL VAULT
        </Link>
      </div>
    </div>
  );
}
