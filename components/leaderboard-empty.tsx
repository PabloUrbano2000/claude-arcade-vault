import Link from "next/link";

/** Shown when a game has no saved scores yet (detail page and Hall of Fame). */
export function LeaderboardEmpty({ gameId }: { gameId: string }) {
  return (
    <div className="lb-empty">
      <div className="lb-empty-slot" aria-hidden="true">
        <span className="rk">#01</span>
        <span className="lb-empty-name">
          ___<span className="blink">_</span>
        </span>
        <span className="sc">0</span>
      </div>
      <p className="pixel lb-empty-title">SÉ EL PRIMERO</p>
      <p className="lb-empty-text">Nadie ha guardado una puntuación en este juego todavía. El primer puesto está libre.</p>
      <Link href={`/juegos/${gameId}/jugar`} className="btn">
        ▶  JUGAR
      </Link>
    </div>
  );
}
