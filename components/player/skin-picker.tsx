"use client";

import { useId } from "react";
import type { GameSkins } from "@/lib/games/types";

interface SkinPickerProps {
  skins: GameSkins;
  active: string;
  /** byPointer: chosen with a mouse or a finger (a click with a click count), not the keyboard. */
  onChoose: (skin: string, byPointer: boolean) => void;
}

/**
 * Skin selector of the start screen (SPEC 11), drawn as a CRT monitor's on-screen menu: the
 * active skin in inverse video. Clicks stop here, so choosing a skin never starts the run.
 */
export function SkinPicker({ skins, active, onChoose }: SkinPickerProps) {
  const labelId = useId();
  return (
    <div className="player-skins" role="group" aria-labelledby={labelId} onClick={(e) => e.stopPropagation()}>
      <span id={labelId} className="player-skins-label">
        ASPECTO
      </span>
      <div className="player-skins-options">
        {Object.entries(skins).map(([id, name]) => (
          <button
            key={id}
            type="button"
            className="player-skin"
            aria-pressed={id === active}
            onClick={(e) => onChoose(id, e.detail > 0)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
