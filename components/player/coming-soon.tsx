import Link from "next/link";
import type { Game } from "@/lib/data";

/** Shown at /juegos/[id]/jugar for games that have no playable module yet. */
export function ComingSoon({ game }: { game: Game }) {
  return (
    <section className="av-soon fade-in">
      <div className="crt">
        <div className="crt-screen">
          <div className={"cover-bg av-soon-cover " + game.cover} aria-hidden="true"></div>
          <div className="crt-content av-soon-content">
            <div>
              <h1 className="pixel neon-cyan av-soon-title">{game.title}</h1>
              <div className="pixel neon-yellow av-soon-status">PRÓXIMAMENTE</div>
            </div>
          </div>
        </div>
        <div className="crt-bottom" aria-hidden="true">
          <span className="led av-soon-led">EN ESPERA</span>
          <span>CRT-83</span>
        </div>
      </div>

      <p className="av-soon-text">
        Este juego todavía no se puede jugar. Mira su ficha o elige otro en la biblioteca.
      </p>
      <div className="av-soon-actions">
        <Link href={`/juegos/${game.id}`} className="btn lg">
          VER FICHA
        </Link>
        <Link href="/games" className="btn ghost lg">
          VOLVER AL VAULT
        </Link>
      </div>
    </section>
  );
}
