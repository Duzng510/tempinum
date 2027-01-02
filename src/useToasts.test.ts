import { describe, expect, it } from "vitest";
import { MAX_TOASTS, MIN_RESUME_MS, TTL_MS } from "./toastDrag.ts";
import { createToastQueue } from "./useToasts.ts";

/** A clock the test drives by hand: jsdom is rejected (SPEC §2), so the countdown cannot be waited out in
    real time and a timer that reads the wall clock is a flake waiting to happen. */
function makeClock() {
  let t = 0;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => t,
    setTimer(fn: () => void, ms: number): unknown {
      const handle = ++seq;
      timers.set(handle, { at: t + ms, fn });
      return handle;
    },
    clearTimer(handle: unknown) {
      timers.delete(handle as number);
    },
    /** What each armed timer still has to give, in the order it would fire. */
    armed: () => [...timers.values()].map((x) => x.at - t).sort((a, b) => a - b),
    advance(steps: number) {
      const target = t + steps;
      for (;;) {
        const due = [...timers.entries()]
          .filter(([, x]) => x.at <= target && x.at >= t)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        t = Math.max(t, due[1].at);
        due[1].fn();
      }
      t = target;
    },
  };
}

function makeQueue() {
  const clock = makeClock();
  const queue = createToastQueue({
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
  });
  return { clock, queue };
}

const only = (queue: ReturnType<typeof createToastQueue>, n: number) => queue.snapshot()[n]?.lines[0];

describe("the queue starts empty and appends", () => {
  it("holds no card before anything is said", () => {
    const { queue } = makeQueue();
    expect(queue.snapshot()).toEqual([]);
  });

  it("turns one message into a card with one line", () => {
    const { queue } = makeQueue();
    queue.push("Đã xoá mục lịch.");
    expect(queue.snapshot()).toHaveLength(1);
    expect(only(queue, 0)).toBe("Đã xoá mục lịch.");
    expect(queue.snapshot()[0]?.tone).toBe("info");
    expect(queue.snapshot()[0]?.held).toBe(false);
  });

  it("keeps a warning gathered into one card in order", () => {
    const { queue } = makeQueue();
    queue.push(["Trùng giờ với Học Toán.", "Trùng giờ với Ăn trưa."], "warning");
    expect(queue.snapshot()[0]?.lines).toEqual(["Trùng giờ với Học Toán.", "Trùng giờ với Ăn trưa."]);
    expect(queue.snapshot()[0]?.tone).toBe("warning");
  });

  it("gives every card its own id", () => {
    const { queue } = makeQueue();
    queue.push("Một.");
    queue.push("Hai.");
    const [a, b] = queue.snapshot();
    expect(a?.id).toBeTruthy();
    expect(a?.id).not.toBe(b?.id);
  });
});

describe("the stack holds three cards", () => {
  it("drops the oldest when a fourth arrives", () => {
    const { queue } = makeQueue();
    for (const line of ["Một.", "Hai.", "Ba.", "Bốn."]) queue.push(line);
    expect(queue.snapshot()).toHaveLength(MAX_TOASTS);
    expect(queue.snapshot().map((t) => t.lines[0])).toEqual(["Hai.", "Ba.", "Bốn."]);
  });

  it("unarms the clock of the card it dropped", () => {
    const { queue, clock } = makeQueue();
    for (const line of ["Một.", "Hai.", "Ba.", "Bốn."]) queue.push(line);
    expect(clock.armed()).toEqual([TTL_MS, TTL_MS, TTL_MS]);
    clock.advance(TTL_MS);
    expect(queue.snapshot().map((t) => t.lines[0])).toEqual([]);
  });
});

describe("the countdown", () => {
  it("retires a card that nobody touches after exactly the shared threshold", () => {
    const { queue, clock } = makeQueue();
    queue.push("Đã thêm ghi chú.");
    expect(clock.armed()).toEqual([TTL_MS]);
    clock.advance(TTL_MS - 1);
    expect(queue.snapshot()).toHaveLength(1);
    clock.advance(1);
    expect(queue.snapshot()).toEqual([]);
  });

  it("counts each card's own time from when it appeared", () => {
    const { queue, clock } = makeQueue();
    queue.push("A.");
    clock.advance(2_000);
    queue.push("B.");
    clock.advance(TTL_MS - 1);
    expect(queue.snapshot().map((t) => t.lines[0])).toEqual(["B."]);
    clock.advance(1);
    expect(queue.snapshot()).toEqual([]);
  });

  it("freezes the card a finger is on and lets the others retire", () => {
    const { queue, clock } = makeQueue();
    queue.push("A.");
    clock.advance(1_000);
    queue.push("B.");
    queue.hold(queue.snapshot()[0]!.id);
    clock.advance(TTL_MS);
    expect(queue.snapshot().map((t) => t.lines[0])).toEqual(["A."]);
  });
});

describe("a hold freezes the countdown and releases exactly what is left", () => {
  it("resumes with the time that remained, not a fresh full timer", () => {
    const { queue, clock } = makeQueue();
    queue.push("Giữ để đọc.");
    clock.advance(2_000);
    queue.hold(queue.snapshot()[0]!.id);
    expect(clock.armed()).toEqual([]);
    expect(queue.snapshot()[0]?.held).toBe(true);
    clock.advance(10_000);
    expect(queue.snapshot()).toHaveLength(1);
    queue.release(queue.snapshot()[0]!.id);
    expect(queue.snapshot()[0]?.held).toBe(false);
    expect(clock.armed()).toEqual([TTL_MS - 2_000]);
    clock.advance(TTL_MS - 2_001);
    expect(queue.snapshot()).toHaveLength(1);
    clock.advance(1);
    expect(queue.snapshot()).toEqual([]);
  });

  it("never hands back less than the minimum read time", () => {
    const { queue, clock } = makeQueue();
    queue.push("Sắp hết giờ.");
    clock.advance(TTL_MS - 200);
    queue.hold(queue.snapshot()[0]!.id);
    queue.release(queue.snapshot()[0]!.id);
    expect(clock.armed()).toEqual([MIN_RESUME_MS]);
  });

  it("charges nothing extra when the finger settles on an already held card", () => {
    const { queue, clock } = makeQueue();
    queue.push("Hai lần chạm cùng một ngón.");
    clock.advance(2_000);
    const id = queue.snapshot()[0]!.id;
    queue.hold(id);
    clock.advance(1_000);
    queue.hold(id);
    queue.release(id);
    expect(clock.armed()).toEqual([TTL_MS - 2_000]);
  });

  it("keeps a card held past its own deadline alive for the minimum read time", () => {
    const { queue, clock } = makeQueue();
    queue.push("Chậm rồi.");
    clock.advance(TTL_MS - 1);
    const id = queue.snapshot()[0]!.id;
    queue.hold(id);
    clock.advance(5_000);
    queue.release(id);
    expect(clock.armed()).toEqual([MIN_RESUME_MS]);
  });

  it("ignores a release nobody asked for", () => {
    const { queue, clock } = makeQueue();
    queue.push("Không giữ.");
    clock.advance(1_000);
    queue.release(queue.snapshot()[0]!.id);
    expect(clock.armed()).toEqual([TTL_MS - 1_000]);
    clock.advance(TTL_MS - 1_001);
    expect(queue.snapshot()).toHaveLength(1);
    clock.advance(1);
    expect(queue.snapshot()).toEqual([]);
  });
});

describe("dismissing", () => {
  it("takes one card by id and leaves the others armed", () => {
    const { queue, clock } = makeQueue();
    queue.push("A.");
    clock.advance(1_000);
    queue.push("B.");
    const [a, b] = queue.snapshot();
    queue.dismiss(a!.id);
    expect(queue.snapshot().map((t) => t.id)).toEqual([b!.id]);
    expect(clock.armed()).toEqual([TTL_MS]);
  });

  it("unarms a card it removed while it was held", () => {
    const { queue, clock } = makeQueue();
    queue.push("Giữ rồi mới chạm.");
    queue.hold(queue.snapshot()[0]!.id);
    queue.dismiss(queue.snapshot()[0]!.id);
    expect(queue.snapshot()).toEqual([]);
    expect(clock.armed()).toEqual([]);
    clock.advance(TTL_MS);
    expect(queue.snapshot()).toEqual([]);
  });

  it("does nothing about an id that is already gone", () => {
    const { queue, clock } = makeQueue();
    queue.push("A.");
    const armed = clock.armed();
    queue.dismiss("t-nope");
    queue.hold("t-nope");
    queue.release("t-nope");
    expect(queue.snapshot()).toHaveLength(1);
    expect(clock.armed()).toEqual(armed);
  });
});

describe("the store the hook reads", () => {
  it("answers a listener for every change and stops when it is unsubscribed", () => {
    const { queue } = makeQueue();
    const seen: string[] = [];
    const unsubscribe = queue.subscribe(() => seen.push("notify"));
    queue.push("A.");
    queue.hold(queue.snapshot()[0]!.id);
    queue.release(queue.snapshot()[0]!.id);
    queue.dismiss(queue.snapshot()[0]!.id);
    expect(seen).toHaveLength(4);
    unsubscribe();
    queue.push("B.");
    expect(seen).toHaveLength(4);
  });

  it("keeps the same array between changes and a new one after", () => {
    const { queue } = makeQueue();
    const before = queue.snapshot();
    expect(queue.snapshot()).toBe(before);
    queue.push("A.");
    const after = queue.snapshot();
    expect(after).not.toBe(before);
    expect(queue.snapshot()).toBe(after);
  });

  it("says a card is held so the countdown bar can stop with it", () => {
    const { queue } = makeQueue();
    queue.push("A.");
    const id = queue.snapshot()[0]!.id;
    queue.hold(id);
    expect(queue.snapshot()[0]).toMatchObject({ id, held: true });
    queue.release(id);
    expect(queue.snapshot()[0]).toMatchObject({ id, held: false });
  });
});
