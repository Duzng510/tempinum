import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DISMISS_RATIO,
  FADE_WIDTH_FACTOR,
  FLICK_VELOCITY,
  GUARD_PX,
  MAX_TOASTS,
  MIN_OPACITY,
  MIN_RESUME_MS,
  TTL_MS,
  beginDrag,
  clampResume,
  endDrag,
  fadeOpacity,
  moveDrag,
} from "./toastDrag.ts";

/** The card width the reference ships at 390px: stack inset 12px each side, so 366 minus its own padding
    is what `offsetWidth` reports. One number here keeps every distance test about the ratio, not the pixel. */
const CARD_W = 300;

describe("the thresholds are named constants", () => {
  it("carry the six numbers the reference encodes", () => {
    expect({ MAX_TOASTS, TTL_MS, DISMISS_RATIO, FLICK_VELOCITY, GUARD_PX, MIN_RESUME_MS }).toEqual({
      MAX_TOASTS: 3,
      TTL_MS: 6000,
      DISMISS_RATIO: 1 / 3,
      FLICK_VELOCITY: 0.45,
      GUARD_PX: 8,
      MIN_RESUME_MS: 600,
    });
    expect({ MIN_OPACITY, FADE_WIDTH_FACTOR }).toEqual({ MIN_OPACITY: 0.35, FADE_WIDTH_FACTOR: 1.1 });
  });
});

describe("beginDrag and moveDrag", () => {
  it("opens a drag at zero offset with the click still allowed", () => {
    const drag = beginDrag(120, 1_000);
    expect(drag).toEqual({ startX: 120, startedAt: 1_000, dx: 0, blockClick: false });
  });

  it("reports the finger offset from where the card was grabbed", () => {
    const drag = beginDrag(120, 1_000);
    expect(moveDrag(drag, 170).dx).toBe(50);
    expect(moveDrag(drag, 70).dx).toBe(-50);
  });

  it("swallows the click only past the guard, and stays swallowed", () => {
    const drag = beginDrag(120, 1_000);
    expect(moveDrag(drag, 128).blockClick).toBe(false);
    const past = moveDrag(drag, 129);
    expect(past.blockClick).toBe(true);
    expect(moveDrag(past, 121).blockClick).toBe(true);
  });
});

describe("endDrag: the release decision", () => {
  /* Every distance case below is released after a full second of travel, so its velocity stays under
     FLICK_VELOCITY and only the ratio can dismiss the card. Distance and flick have to be proven apart. */
  it("dismisses past a third of the card and springs back at exactly a third", () => {
    const wide = beginDrag(0, 1_000);
    expect(endDrag(moveDrag(wide, 101), { width: CARD_W, now: 2_000 }).action).toBe("dismiss");
    expect(endDrag(moveDrag(wide, 100), { width: CARD_W, now: 2_000 }).action).toBe("spring-back");
    expect(endDrag(moveDrag(wide, 40), { width: CARD_W, now: 2_000 }).action).toBe("spring-back");
  });

  it("dismisses on a flick that never travelled a third of the card", () => {
    const quick = beginDrag(0, 1_000);
    expect(endDrag(moveDrag(quick, 30), { width: CARD_W, now: 1_060 }).action).toBe("dismiss");
  });

  it("counts a velocity of exactly the flick threshold as a flick", () => {
    const exact = beginDrag(0, 1_000);
    expect(endDrag(moveDrag(exact, 9), { width: CARD_W, now: 1_020 }).action).toBe("dismiss");
    expect(endDrag(moveDrag(exact, 8), { width: CARD_W, now: 1_020 }).action).toBe("spring-back");
  });

  it("floors the elapsed time so a same-millisecond release is a flick, never a NaN", () => {
    const instant = beginDrag(0, 1_000);
    expect(endDrag(moveDrag(instant, 20), { width: CARD_W, now: 1_000 }).action).toBe("dismiss");
    expect(endDrag(moveDrag(instant, 20), { width: CARD_W, now: 900 }).action).toBe("dismiss");
    expect(endDrag(moveDrag(instant, 0), { width: CARD_W, now: 1_000 }).action).toBe("spring-back");
  });

  it("reads a swipe to the left as the same gesture as one to the right", () => {
    const left = beginDrag(200, 1_000);
    expect(endDrag(moveDrag(left, 99), { width: CARD_W, now: 2_000 }).action).toBe("dismiss");
    expect(endDrag(moveDrag(left, 101), { width: CARD_W, now: 2_000 }).action).toBe("spring-back");
  });

  it("springs back when the pointer is taken away, however far it had gone", () => {
    const lost = beginDrag(0, 1_000);
    const taken = moveDrag(lost, 400);
    expect(endDrag(taken, { width: CARD_W, now: 1_010, cancelled: true }).action).toBe("spring-back");
    expect(endDrag(taken, { width: CARD_W, now: 2_000, cancelled: true }).action).toBe("spring-back");
  });

  it("refuses a distance verdict for a card it cannot measure", () => {
    const unmeasured = beginDrag(0, 1_000);
    expect(endDrag(moveDrag(unmeasured, 50), { width: 0, now: 1_200 }).action).toBe("spring-back");
    expect(endDrag(moveDrag(unmeasured, 50), { width: -1, now: 1_200 }).action).toBe("spring-back");
  });

  it("hands the release back the offset the card is sitting at", () => {
    const drag = beginDrag(500, 1_000);
    expect(endDrag(moveDrag(drag, 560), { width: CARD_W, now: 1_100 }).dx).toBe(60);
  });
});

describe("fadeOpacity", () => {
  it("starts solid and thins as the card leaves", () => {
    expect(fadeOpacity(0, CARD_W)).toBe(1);
    expect(fadeOpacity(CARD_W * 0.55, CARD_W)).toBeCloseTo(0.5, 10);
  });

  it("never fades a card out of sight", () => {
    expect(fadeOpacity(CARD_W * 4, CARD_W)).toBe(MIN_OPACITY);
    expect(fadeOpacity(-CARD_W * 4, CARD_W)).toBe(MIN_OPACITY);
  });

  it("stays solid for a card with no measured width", () => {
    expect(fadeOpacity(80, 0)).toBe(1);
  });
});

describe("clampResume", () => {
  it("keeps a countdown the finger sat on from expiring on touch-up", () => {
    expect(clampResume(0)).toBe(MIN_RESUME_MS);
    expect(clampResume(-500)).toBe(MIN_RESUME_MS);
    expect(clampResume(599)).toBe(MIN_RESUME_MS);
    expect(clampResume(600)).toBe(MIN_RESUME_MS);
    expect(clampResume(601)).toBe(601);
    expect(clampResume(TTL_MS)).toBe(TTL_MS);
  });
});

describe("the drag module touches no DOM", () => {
  it("holds no host object, event type or listener call", () => {
    const source = readFileSync(new URL("./toastDrag.ts", import.meta.url), "utf8");
    const domToken =
      /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|PointerEvent|MouseEvent|TouchEvent|HTMLElement|Element|Node|CSSStyleDeclaration)\b|addEventListener|querySelector|offsetWidth|clientX/;
    expect(source.match(new RegExp(domToken, "g")) ?? []).toEqual([]);
  });

  it("takes numbers, not an event, from its callers", () => {
    expect(beginDrag(10, 20)).toHaveProperty("startX", 10);
    expect(endDrag(beginDrag(10, 20), { width: 100, now: 20 })).toHaveProperty("action");
  });
});
