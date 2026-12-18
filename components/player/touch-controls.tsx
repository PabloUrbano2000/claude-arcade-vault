"use client";

import { useRef, useState, type PointerEvent } from "react";
import { TouchSymbol } from "@/components/player/touch-symbol";
import type { ButtonSlot, DpadArm, GameControl } from "@/lib/games/types";

interface TouchControlsProps {
  controls: GameControl[];
  /** GameModule.dpadDiagonals */
  diagonals: boolean;
  onInput: (action: string, pressed: boolean) => void;
}

/**
 * Touch gamepad laid over the CRT screen (SPEC 16), with the look of the Gamepad MK-II
 * (SPEC 17): a d-pad on the left and a diamond of buttons on the right. CSS shows it only on touch screens (pointer: coarse). Each finger is an
 * independent pointer, so the d-pad and several buttons can be held at once.
 */
export function TouchControls({ controls, diagonals, onInput }: TouchControlsProps) {
  const buttons = controls.filter((c) => "button" in c.touch);
  return (
    <div className="touch-pad">
      <Dpad controls={controls} diagonals={diagonals} onInput={onInput} />
      {buttons.length > 0 && (
        <div className="pad-buttons">
          {buttons.map((c) => (
            <PadButton key={c.action} control={c} onInput={onInput} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── D-pad ─────────────────────────────────────────────────────────────────────

const ARMS: readonly DpadArm[] = ["up", "right", "down", "left"];
const ARM_VECTOR: Record<DpadArm, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** Radius of the center, as a fraction of the d-pad's half side, where no arm counts. */
const DEAD_ZONE = 0.22;
/** An arm counts within 67.5° of the finger: each arm gets 135°, and arms overlap at the corners. */
const ARM_COS = Math.cos((67.5 * Math.PI) / 180);

/** Arms pressed by a finger at (x, y), measured from the center in fractions of the half side. */
function resolveArms(x: number, y: number, available: DpadArm[], diagonals: boolean): DpadArm[] {
  const distance = Math.hypot(x, y);
  if (distance < DEAD_ZONE) return [];
  const near = available
    .map((arm) => ({ arm, cos: (x * ARM_VECTOR[arm][0] + y * ARM_VECTOR[arm][1]) / distance }))
    .filter((a) => a.cos > ARM_COS);
  if (diagonals) return near.map((a) => a.arm);
  const best = near.reduce<(typeof near)[number] | null>((a, b) => (a && a.cos >= b.cos ? a : b), null);
  return best ? [best.arm] : [];
}

const ARM_ARROW: Record<DpadArm, string> = { up: "▲", right: "▶", down: "▼", left: "◀" };

function Dpad({ controls, diagonals, onInput }: TouchControlsProps) {
  const [held, setHeld] = useState<DpadArm[]>([]);
  const heldRef = useRef<DpadArm[]>([]);
  const pointerRef = useRef<number | null>(null);

  const byArm = new Map<DpadArm, GameControl>();
  for (const c of controls) if ("dpad" in c.touch) byArm.set(c.touch.dpad, c);
  const available = [...byArm.keys()];

  // Releases first, so sliding from ▲ to ◀ reaches the game as "up off, left on".
  const update = (next: DpadArm[]) => {
    const prev = heldRef.current;
    for (const arm of prev) if (!next.includes(arm)) onInput(byArm.get(arm)!.action, false);
    for (const arm of next) if (!prev.includes(arm)) onInput(byArm.get(arm)!.action, true);
    heldRef.current = next;
    setHeld(next);
  };

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const half = rect.width / 2;
    const x = (e.clientX - rect.left - half) / half;
    const y = (e.clientY - rect.top - rect.height / 2) / half;
    update(resolveArms(x, y, available, diagonals));
  };

  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerRef.current) return;
    pointerRef.current = null;
    update([]);
  };

  return (
    <div
      className="pad-dpad"
      role="group"
      aria-label="CRUCETA"
      onPointerDown={(e) => {
        // The CRT must not get it: in BLOQUE BUSTER it would move the paddle to the finger.
        e.stopPropagation();
        if (pointerRef.current !== null) return;
        // Captured, so the d-pad keeps tracking the finger after it slides off.
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerRef.current = e.pointerId;
        track(e);
      }}
      onPointerMove={(e) => {
        // Other fingers sliding over the d-pad still reach the CRT.
        if (e.pointerId !== pointerRef.current) return;
        e.stopPropagation();
        track(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Only drawings: the group reads the finger, so it can slide from one key to another. */}
      {ARMS.map((arm) => (
        <span
          key={arm}
          className={`dpad-arm ${arm}` + (byArm.has(arm) ? "" : " off") + (held.includes(arm) ? " held" : "")}
        >
          <TouchSymbol symbol={ARM_ARROW[arm]} />
        </span>
      ))}
      <span className="dpad-hub" />
    </div>
  );
}

// ── Buttons ───────────────────────────────────────────────────────────────────

function PadButton({ control, onInput }: { control: GameControl; onInput: TouchControlsProps["onInput"] }) {
  // The pressed look is tracked here because :active only follows the first finger.
  const [held, setHeld] = useState(false);
  const press = (pressed: boolean) => {
    setHeld(pressed);
    onInput(control.action, pressed);
  };
  const slot: ButtonSlot = "button" in control.touch ? control.touch.button : "bottom";

  return (
    <button
      type="button"
      className={`pad-btn ${slot}` + (held ? " held" : "")}
      aria-label={control.label}
      onPointerDown={(e) => {
        e.stopPropagation();
        // Captured, so the release arrives even if the finger slides off the button.
        e.currentTarget.setPointerCapture(e.pointerId);
        press(true);
      }}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <TouchSymbol symbol={control.touchLabel} />
    </button>
  );
}
