"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { GameOverModal } from "@/components/player/game-over-modal";
import { SkinPicker } from "@/components/player/skin-picker";
import { TouchControls } from "@/components/player/touch-controls";
import { TouchSymbol } from "@/components/player/touch-symbol";
import { useGameSkin } from "@/components/player/use-game-skin";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/data";
import { getGameModule } from "@/lib/games/registry";
import type { GameEngine, GameStats } from "@/lib/games/types";

type PlayerPhase = "ready" | "playing" | "paused" | "over";

const INITIAL_STATS: GameStats = { score: 0, lives: 3, level: 1 };

/** Space and Enter must keep activating the button or link that has the focus. */
const isInteractive = (target: EventTarget | null) =>
  target instanceof Element && target.closest("a, button, input") !== null;

/** Runs any game of the registry: HUD, CRT, keyboard and pause (SPEC 05). */
export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const gameModule = getGameModule(game.id);

  const [phase, setPhase] = useState<PlayerPhase>("ready");
  const [stats, setStats] = useState<GameStats>(INITIAL_STATS);
  const [skin, chooseSkin] = useGameSkin(game.id, gameModule?.skins);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const crtRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // With Cache Components, leaving the page hides it (React Activity) instead of unmounting
  // it: effects are cleaned up but state survives. The run dies with its engine, so the
  // player must go back to "ready" here or it would return showing a dead run.
  useLayoutEffect(() => {
    if (!canvasRef.current || !gameModule) return;
    const engine = gameModule.create(canvasRef.current, {
      onStats: setStats,
      onGameOver: () => setPhase("over"),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
      setPhase("ready");
      setStats(INITIAL_STATS);
    };
  }, [gameModule]);

  // Skins (SPEC 11). Declared after the effect that creates the engine, so a new engine gets the
  // chosen skin before the first paint. Only on the start screen: a run never changes its look.
  useLayoutEffect(() => {
    if (phase === "ready") engineRef.current?.setSkin(skin);
  }, [phase, skin, gameModule]);

  // Moves the focus away from the HUD buttons so Space fires instead of pressing them again.
  const focusScreen = () => screenRef.current?.focus({ preventScroll: true });

  // After a click or a tap the focus goes back to the CRT, so Space starts the run. With the
  // keyboard it stays on the button.
  const pickSkin = (next: string, byPointer: boolean) => {
    chooseSkin(next);
    if (byPointer) focusScreen();
  };

  const releaseInputs = useCallback(() => {
    for (const control of gameModule?.controls ?? []) engineRef.current?.setInput(control.action, false);
  }, [gameModule]);

  const start = useCallback(() => {
    releaseInputs();
    engineRef.current?.start();
    setPhase("playing");
    focusScreen();
  }, [releaseInputs]);

  const pause = useCallback(() => {
    engineRef.current?.pause();
    releaseInputs();
    setPhase("paused");
    focusScreen();
  }, [releaseInputs]);

  const resume = useCallback(() => {
    engineRef.current?.resume();
    setPhase("playing");
    focusScreen();
  }, []);

  const finish = () => engineRef.current?.finish();

  // Keyboard. Nothing is captured once the run is over, so the name field works normally.
  useEffect(() => {
    if (phase === "over" || !gameModule) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        if (e.repeat) return;
        if (phase === "playing") pause();
        else if (phase === "paused") resume();
        return;
      }

      if (e.code === "Space" && isInteractive(e.target)) return;
      const control = gameModule.controls.find((c) => c.code === e.code);
      if (!control && e.code !== "Space") return;
      e.preventDefault(); // Arrows and Space would scroll the page
      if (e.repeat) return;
      if (phase === "ready" && e.code === "Space") start();
      else if (phase === "playing" && control) engineRef.current?.setInput(control.action, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const control = gameModule.controls.find((c) => c.code === e.code);
      if (control) engineRef.current?.setInput(control.action, false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, gameModule, start, pause, resume]);

  // Automatic pause. Coming back never resumes on its own.
  useEffect(() => {
    if (phase !== "playing") return;
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [phase, pause]);

  // iOS reads a tap followed by a resting finger as a text selection, and opens the copy menu over
  // the run. CSS can't stop that gesture (WebKit bug 240011), only preventing its touchstart can.
  // Native listener: React's onTouchStart is passive. Pointer events, the gamepad's, still arrive.
  useEffect(() => {
    const crt = crtRef.current;
    if (phase !== "playing" || !crt) return;
    const onTouchStart = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    crt.addEventListener("touchstart", onTouchStart, { passive: false });
    return () => crt.removeEventListener("touchstart", onTouchStart);
  }, [phase]);

  const inRun = phase === "playing" || phase === "paused";

  // Pointer input (SPEC 08): only for games that declare it, and only while playing.
  const pointerLive = phase === "playing" && gameModule?.pointer !== undefined;
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!e.isPrimary || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    engineRef.current?.setPointer?.((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  };

  return (
    <div className="av-player fade-in">
      <h1 className="sr-only">{game.title}</h1>
      <div className="player-hud" inert={phase === "over"}>
        <div className="hud-stats">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>{user?.name ?? "INVITADO"}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{stats.score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v" role="img" aria-label={String(stats.lives)}>
              {"♥ ".repeat(stats.lives).trim() || "—"}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(stats.level).padStart(2, "0")}</div>
          </div>
          {gameModule && (
            <div className="hud-stat skin">
              <div className="l">Skin</div>
              <div className="v">{gameModule.skins[skin] ?? gameModule.skins.clasico}</div>
            </div>
          )}
        </div>
        <div className="hud-actions">
          <button type="button" className="btn yellow" onClick={phase === "paused" ? resume : pause} disabled={!inRun}>
            {phase === "paused" ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={finish} disabled={!inRun}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt" ref={crtRef} inert={phase === "over"}>
        <div
          className={"crt-screen" + (pointerLive ? " pointer-live" : "")}
          ref={screenRef}
          tabIndex={-1}
          onPointerDown={pointerLive ? onPointer : undefined}
          onPointerMove={pointerLive ? onPointer : undefined}
        >
          <canvas ref={canvasRef} className="player-canvas" role="img" aria-label={`Pantalla de ${game.title}`} />

          {/* SPEC 16: only while playing. Pausing releases every action and unmounts it. */}
          {phase === "playing" && gameModule && (
            <TouchControls
              controls={gameModule.controls}
              diagonals={gameModule.dpadDiagonals ?? false}
              onInput={(action, pressed) => engineRef.current?.setInput(action, pressed)}
            />
          )}

          {phase === "ready" && (
            <div className="crt-content player-overlay player-start" onClick={start}>
              <div>
                <dl className="player-controls">
                  {gameModule?.controls.map((c) => (
                    <div key={c.action}>
                      <dt>
                        <span className="only-keyboard">{c.keyLabel}</span>
                        <span className="only-touch">
                          <TouchSymbol symbol={c.touchLabel} />
                        </span>
                      </dt>
                      <dd>{c.label}</dd>
                    </div>
                  ))}
                  {gameModule?.pointer && (
                    <div>
                      <dt>
                        <span className="only-keyboard">{gameModule.pointer.keyLabel}</span>
                        <span className="only-touch">{gameModule.pointer.touchLabel}</span>
                      </dt>
                      <dd>{gameModule.pointer.label}</dd>
                    </div>
                  )}
                  <div className="only-keyboard">
                    <dt>P</dt>
                    <dd>PAUSA</dd>
                  </div>
                </dl>
                {gameModule && <SkinPicker skins={gameModule.skins} active={skin} onChoose={pickSkin} />}
                {/* The click bubbles up to the overlay, which starts the run. */}
                <button type="button" className="pixel neon-yellow player-start-btn">
                  PULSA PARA EMPEZAR
                </button>
              </div>
            </div>
          )}

          {phase === "paused" && (
            <div className="crt-content player-overlay">
              <div role="status">
                <div className="pixel neon-yellow player-overlay-title">EN PAUSA</div>
                <div className="mono player-overlay-hint">PULSA REANUDAR PARA CONTINUAR</div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom" aria-hidden="true">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {phase === "over" && <GameOverModal gameId={game.id} score={stats.score} onRestart={start} />}
    </div>
  );
}
