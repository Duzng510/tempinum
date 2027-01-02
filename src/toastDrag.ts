/** Every number the toast gesture is judged by lives here, so a card cannot be tuned twice. The file is
    arithmetic only: callers hand it plain positions and timestamps and keep the host side to themselves. */

/** How many cards the stack shows at once; the oldest one gives its place to the newest. */
export const MAX_TOASTS = 3;

/** How long a card stays up with no finger on it. */
export const TTL_MS = 6_000;

/** How far across its own width a card must sit to fly off — past a third, and a release at exactly a
    third springs back. Strictly greater: the boundary belongs to the card. */
export const DISMISS_RATIO = 1 / 3;

/** A short, fast push dismisses without travelling the full third, measured in pixels per millisecond. */
export const FLICK_VELOCITY = 0.45;

/** Travel that stops the browser's own tap verdict from reaching the card. Strictly greater again: a
    one-pixel tremor is still a tap. */
export const GUARD_PX = 8;

/** The least time a card gets back after a hold, so a finger that arrives late to a dying card still
    reads it. */
export const MIN_RESUME_MS = 600;

/** How faint a dragged card may go before it is invisible, and the width span that fade is spread over. */
export const MIN_OPACITY = 0.35;
export const FADE_WIDTH_FACTOR = 1.1;

/** Where a hold began, in the caller's own coordinate and clock. Nothing here names a pointer type. */
export type Drag = {
  readonly startX: number;
  readonly startedAt: number;
  readonly dx: number;
  readonly blockClick: boolean;
};

export function beginDrag(x: number, now: number): Drag {
  return { startX: x, startedAt: now, dx: 0, blockClick: false };
}

/** The offset is always measured from the grab, so a finger that returns home releases at zero. Once a
    drag has left the guard it stays swallowed even if the finger comes back — a tap verdict at the end of
    a swipe is the bug the guard exists for. */
export function moveDrag(drag: Drag, x: number): Drag {
  const dx = x - drag.startX;
  return { ...drag, dx, blockClick: drag.blockClick || Math.abs(dx) > GUARD_PX };
}

/** Two ways out of a hold: far enough across the card, or fast enough to mean it. A pointer taken away
    from the card is not a verdict about it, so a cancelled release always springs back. */
export function endDrag(
  drag: Drag,
  opts: { width: number; now: number; cancelled?: boolean },
): { readonly action: "dismiss" | "spring-back"; readonly dx: number } {
  const travel = Math.abs(drag.dx);
  if (opts.cancelled) return { action: "spring-back", dx: drag.dx };
  const distance = opts.width > 0 && travel > opts.width * DISMISS_RATIO;
  const velocity = travel / Math.max(1, opts.now - drag.startedAt);
  return { action: distance || velocity >= FLICK_VELOCITY ? "dismiss" : "spring-back", dx: drag.dx };
}

/** A card being dragged fades as it goes and never below the floor, so it stays readable off the edge. */
export function fadeOpacity(dx: number, width: number): number {
  if (width <= 0) return 1;
  return Math.max(MIN_OPACITY, 1 - Math.abs(dx) / (width * FADE_WIDTH_FACTOR));
}

/** What a released card is given back: exactly the time it had left, unless the finger sat on almost all
    of it, in which case it gets the minimum. */
export function clampResume(remainingMs: number): number {
  return Math.max(MIN_RESUME_MS, remainingMs);
}
