/** Drawn symbols, in a 24×24 box. As text they depend on each phone's fonts (⟳ and ⤓ came out tiny). */
const FILLED: Record<string, string> = {
  "▲": "M12 4 21 19H3Z",
  "▶": "M20 12 5 21V3Z",
  "▼": "M12 20 3 5H21Z",
  "◀": "M4 12 19 3V21Z",
  "●": "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z",
};
const STROKED: Record<string, string> = {
  "⟳": "M19.5 12a7.5 7.5 0 1 1-2.4-5.5M17.8 2.5V7h-4.5",
  "⤓": "M12 3v12M6.5 10 12 15.5 17.5 10M5 20.5h14",
};

/** A control's touchLabel as a 1em icon (SPEC 17), or as text if it has no drawing. */
export function TouchSymbol({ symbol }: { symbol: string }) {
  const filled = FILLED[symbol];
  const stroked = STROKED[symbol];
  if (!filled && !stroked) return symbol;
  return (
    <svg className="touch-symbol" viewBox="0 0 24 24" aria-hidden="true">
      {filled && <path d={filled} fill="currentColor" />}
      {stroked && (
        <path d={stroked} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}
