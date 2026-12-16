"use client";

import { useRouter } from "next/navigation";
import { Suspense, use, useRef } from "react";
import type { Game, GameStats } from "@/lib/data";

/** Reads the streamed stats; suspends until they arrive. */
function BestScore({ id, stats }: { id: string; stats: Promise<Record<string, GameStats>> }) {
  const s = use(stats)[id];
  return <>{s && s.plays > 0 ? s.best.toLocaleString("es-ES") : "—"}</>;
}

interface GameCardProps {
  game: Game;
  stats: Promise<Record<string, GameStats>>;
}

export function GameCard({ game, stats }: GameCardProps) {
  const router = useRouter();
  const tiltRef = useRef<HTMLDivElement>(null);
  const href = `/juegos/${game.id}`;
  const go = () => router.push(href);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };
  const onLeave = () => {
    if (tiltRef.current) tiltRef.current.style.transform = "";
  };

  const btnColor = game.color === "magenta" ? "magenta" : game.color === "yellow" ? "yellow" : "";

  return (
    <div ref={tiltRef} className="card" onMouseMove={onMove} onMouseLeave={onLeave} onClick={go}>
      <div className="cover">
        <div className={"cover-bg " + game.cover}></div>
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>
              <Suspense fallback="···">
                <BestScore id={game.id} stats={stats} />
              </Suspense>
            </b>
          </div>
          <button
            className={"btn " + btnColor}
            onClick={(e) => {
              e.stopPropagation();
              go();
            }}
          >
            JUGAR
          </button>
        </div>
      </div>
    </div>
  );
}
