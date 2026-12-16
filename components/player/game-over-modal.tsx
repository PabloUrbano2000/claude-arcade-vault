"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveScore } from "@/app/juegos/[id]/jugar/actions";
import { useSession } from "@/components/session-provider";

const GUEST = "INVITADO";
const MAX_NAME = 10;

type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Uppercase, only the characters scores accept (A-Z, 0-9, _ and space), trimmed. Empty → INVITADO. */
function toPlayerName(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9_ ]/g, "").slice(0, MAX_NAME).trim();
  return clean || GUEST;
}

interface GameOverModalProps {
  gameId: string;
  score: number;
  onRestart: () => void;
}

/** Mounted once per finished run, so the name and the saved flag start fresh each time. */
export function GameOverModal({ gameId, score, onRestart }: GameOverModalProps) {
  const { user } = useSession();
  const [name, setName] = useState(user?.name ?? GUEST);
  const [status, setStatus] = useState<SaveStatus>("idle");
  // Guards double clicks: state updates are async, a second submit could slip through.
  const inFlight = useRef(false);
  const modalRef = useRef<HTMLDivElement>(null);

  // The player is probably still hammering Space when the run ends: focusing the dialog
  // itself, not the field or a button, keeps those presses from typing or activating anything.
  useEffect(() => {
    modalRef.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current || status === "saved") return;
    inFlight.current = true;
    setStatus("saving");

    let ok = false;
    try {
      ok = (await saveScore({ gameId, playerName: toPlayerName(name), score })).ok;
    } catch {
      ok = false; // network down: the action never answered
    }

    inFlight.current = false;
    setStatus(ok ? "saved" : "error");
    modalRef.current?.focus({ preventScroll: true });
  };

  const locked = status === "saving" || status === "saved";

  return (
    <div className="modal-bd">
      <div
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-over-title"
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <h2 id="game-over-title">FIN DEL JUEGO</h2>
        <div className="final-label">PUNTUACIÓN FINAL</div>
        <div className="final">{score.toLocaleString("es-ES")}</div>
        <form className="input-row" onSubmit={onSubmit}>
          <input
            value={name}
            // Uppercase comes from CSS and is applied on save: rewriting the value while
            // typing would send the caret to the end.
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME}
            placeholder="TUS INICIALES"
            aria-label="Nombre para la puntuación"
            autoComplete="off"
            spellCheck={false}
            disabled={locked}
          />
          <button type="submit" className="btn yellow" disabled={locked}>
            {status === "saving" ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
          </button>
        </form>
        {status === "saved" && (
          <div className="toast-saved" role="status">
            ▸ PUNTUACIÓN GUARDADA_
          </div>
        )}
        {status === "error" && (
          <div className="toast-saved toast-error" role="alert">
            ▸ ERROR AL GUARDAR_
          </div>
        )}
        <div className="actions">
          <button type="button" className="btn" onClick={onRestart}>
            JUGAR DE NUEVO
          </button>
          <Link href="/games" className="btn magenta">
            VOLVER AL VAULT
          </Link>
        </div>
      </div>
    </div>
  );
}
