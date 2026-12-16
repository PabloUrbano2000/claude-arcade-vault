import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeaderboardEmpty } from "@/components/leaderboard-empty";
import { getGame, getGames, getGameStats, getLeaderboard } from "@/lib/catalog";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

/** «Partidas» or «Mejor global», read at request time. "—" when the game has no scores. */
async function StatValue({ id, field }: { id: string; field: "plays" | "best" }) {
  const s = (await getGameStats())[id];
  return <>{s && s.plays > 0 ? s[field].toLocaleString("es-ES") : "—"}</>;
}

const topClass = (i: number) => (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "");

/** Top 10, read at request time. */
async function DetailLeaderboard({ id }: { id: string }) {
  const rows = await getLeaderboard(id, 10);
  if (rows.length === 0) return <LeaderboardEmpty gameId={id} />;

  return rows.map((r, i) => (
    <div key={r.name} className={"lb-row" + topClass(i)}>
      <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
      <div className="pl">
        {r.name}
        <div className="lb-date">{r.date}</div>
      </div>
      <div className="sc">{r.score.toLocaleString("es-ES")}</div>
    </div>
  ));
}

function LeaderboardLoading() {
  return Array.from({ length: 3 }, (_, i) => (
    <div key={i} className="lb-row loading" aria-hidden="true">
      <div className="rk">#{String(i + 1).padStart(2, "0")}</div>
      <div className="pl">···</div>
      <div className="sc">···</div>
    </div>
  ));
}

export default async function GameDetailPage({ params }: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">
                <Suspense fallback="···">
                  <StatValue id={game.id} field="plays" />
                </Suspense>
              </div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v" style={{ color: "var(--magenta)", textShadow: "0 0 6px rgba(255,0,110,0.5)" }}>
                <Suspense fallback="···">
                  <StatValue id={game.id} field="best" />
                </Suspense>
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v" style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}>
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶  JUGAR AHORA
            </Link>
            <Link href="/games" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          <Suspense fallback={<LeaderboardLoading />}>
            <DetailLeaderboard id={game.id} />
          </Suspense>
        </div>
      </aside>
    </div>
  );
}
