"use client";

import { useState } from "react";
import type { GameControl } from "@/lib/games/types";

interface TouchControlsProps {
  controls: GameControl[];
  disabled: boolean;
  onInput: (action: string, pressed: boolean) => void;
}

/**
 * One button per game control. CSS shows them only on touch screens (pointer: coarse).
 * Each finger is an independent pointer, so several buttons can be held at once. The pressed
 * look is tracked here because :active only follows the first finger.
 */
export function TouchControls({ controls, disabled, onInput }: TouchControlsProps) {
  const [held, setHeld] = useState<Record<string, boolean>>({});
  const press = (action: string, pressed: boolean) => {
    setHeld((h) => ({ ...h, [action]: pressed }));
    onInput(action, pressed);
  };

  return (
    <div className="touch-controls">
      {controls.map((c) => {
        const release = () => press(c.action, false);
        return (
          <button
            key={c.action}
            type="button"
            className={"touch-btn" + (held[c.action] ? " held" : "")}
            aria-label={c.label}
            disabled={disabled}
            onPointerDown={(e) => {
              // Captured, so the release arrives even if the finger slides off the button.
              e.currentTarget.setPointerCapture(e.pointerId);
              press(c.action, true);
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onContextMenu={(e) => e.preventDefault()}
          >
            {c.touchLabel}
          </button>
        );
      })}
    </div>
  );
}
