"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/session-provider";

const GUEST = "INVITADO";
const MAX_NAME = 10;

interface GameOverModalProps {
  gameId: string;
  score: number;
  onRestart: () => void;
}

/** Mounted once per finished run, so the name and the saved flag start fresh each time. */
export function GameOverModal({ gameId, score, onRestart }: GameOverModalProps) {
  const { user, saveScore } = useSession();
  const [name, setName] = useState(user?.name ?? GUEST);
  const [saved, setSaved] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  // The player is probably still hammering Space when the run ends: focusing the dialog
  // itself, not the field or a button, keeps those presses from typing or activating anything.
  useEffect(() => {
    modalRef.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault();
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saved) return;
    saveScore({ game: gameId, score, name: name.trim().toUpperCase().slice(0, MAX_NAME) || GUEST });
    setSaved(true);
    modalRef.current?.focus({ preventScroll: true });
  };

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
        {saved ? (
          <div className="toast-saved" role="status">▸ PUNTUACIÓN GUARDADA_</div>
        ) : (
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
            />
            <button type="submit" className="btn yellow">
              GUARDAR PUNTUACIÓN
            </button>
          </form>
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
