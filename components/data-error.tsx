"use client";

import Link from "next/link";

interface DataErrorProps {
  /** Re-fetches and re-renders the failed segment (error.tsx `retry`). */
  onRetry: () => void;
}

/** Arcade error shown when the vault data (catalog, stats, leaderboard) cannot be loaded. */
export function DataError({ onRetry }: DataErrorProps) {
  return (
    <section className="av-404 fade-in" role="alert">
      <div className="crt av-fault-tv" aria-hidden="true">
        <div className="crt-screen">
          <div className="av-fault-hold"></div>
          <div className="av-fault-tape">FUERA DE SERVICIO</div>
        </div>
        <div className="crt-bottom">
          <span className="led av-fault-led">ERROR</span>
          <span>CRT-83</span>
        </div>
      </div>

      <h1 className="pixel neon-cyan av-404-title">EL VAULT NO RESPONDE</h1>
      <p className="av-404-text">
        No se pudieron cargar los juegos ni las puntuaciones. Suele durar poco: vuelve a intentarlo en unos
        segundos.
      </p>
      <div className="av-fault-actions">
        <button type="button" className="btn lg" onClick={onRetry} autoFocus>
          REINTENTAR
        </button>
        <Link href="/" className="btn ghost lg">
          IR AL INICIO
        </Link>
      </div>
    </section>
  );
}
