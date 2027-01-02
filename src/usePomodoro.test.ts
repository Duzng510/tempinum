import { describe, expect, it } from "vitest";
import { TestStorage } from "./testLocalStorage.ts";
import { KEYS } from "./store.ts";
import {
  DEFAULT_FOCUS_MINUTES,
  FOCUS_PRESETS,
  LONG_BREAK_MINUTES,
  SESSIONS_PER_LONG_BREAK,
  SHORT_BREAK_MINUTES,
  dayKey,
  readStats,
  startFocus,
  writeStats,
} from "./pomodoro.ts";
import { DAY_LABELS } from "./time.ts";
import { createPomodoro } from "./usePomodoro.ts";
import type { StorageLike } from "./store.ts";

/** A clock the test drives by hand, for the reason `src/useToasts.test.ts` gives: a wall-clock timer in a
    node process is a flake waiting to happen, and the countdown cannot be waited out either. */
function makeClock(start = 0) {
  let t = start;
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

const MIN = 60_000;

function makeStore(clockStart = 0, storage: StorageLike = new TestStorage()) {
  const clock = makeClock(clockStart);
  const store = createPomodoro(storage, {
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
  });
  let seen = 0;
  const stop = store.subscribe(() => {
    seen += 1;
  });
  return { clock, store, storage, view: () => store.snapshot(), seen: () => seen, stop };
}

function stored(storage: StorageLike, at: number) {
  return readStats(storage, () => at).stored;
}

describe("opening the screen", () => {
  it("starts idle on the length the reference opens on", () => {
    const { view, clock } = makeStore();
    const v = view();

    expect(FOCUS_PRESETS).toContain(DEFAULT_FOCUS_MINUTES);
    expect(v.presetMinutes).toBe(DEFAULT_FOCUS_MINUTES);
    expect(v.phase).toBe("focus");
    expect(v.running).toBe(false);
    expect(v.remainingSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
    expect(v.totalSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
    expect(v.sessions).toBe(0);
    expect(v.minutes).toBe(0);
    expect(clock.armed()).toEqual([]);
  });

  it("draws seven bars ending on today, all empty on a fresh device", () => {
    const { view, clock } = makeStore();
    const v = view();
    const oldest = clock.now() - 6 * 86_400_000;
    const labels = Array.from({ length: 7 }, (_, i) => DAY_LABELS[new Date(oldest + i * 86_400_000).getDay()]);

    expect(v.bars).toHaveLength(7);
    expect(v.bars.map((b) => b.minutes)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(v.bars.map((b) => b.label)).toEqual(labels);
    expect(v.bars.filter((b) => b.today)).toEqual([v.bars[6]]);
  });

  it("beats for nobody when no screen is watching, and for one listener immediately", () => {
    const storage = new TestStorage();
    const clock = makeClock();
    const store = createPomodoro(storage, { now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer });

    store.toggle();
    expect(clock.armed()).toEqual([]);

    const stop = store.subscribe(() => {});
    expect(clock.armed()).toEqual([1_000]);

    stop();
    expect(clock.armed()).toEqual([]);
    clock.advance(10 * MIN);
    expect(store.snapshot().remainingSec).toBe(DEFAULT_FOCUS_MINUTES * 60 - 10 * 60);
  });
});

describe("a session the screen started", () => {
  it("tells the key an arm is advancing and counts down on the wall clock", () => {
    const { clock, storage, store, view } = makeStore();
    const started = clock.now();
    store.toggle();

    const v = view();
    expect(v.running).toBe(true);
    expect(v.remainingSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
    expect(v.totalSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
    expect(stored(storage, started).session).toEqual({
      phase: "focus",
      minutes: DEFAULT_FOCUS_MINUTES,
      startedAt: started,
      endsAt: started + DEFAULT_FOCUS_MINUTES * MIN,
      completedFocus: 0,
    });

    clock.advance(90_000);
    expect(view().remainingSec).toBe(DEFAULT_FOCUS_MINUTES * 60 - 90);
    expect(view().totalSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
  });

  it("keeps the remainder through a pause and stops claiming a session", () => {
    const { clock, storage, store, view } = makeStore();
    store.toggle();
    clock.advance(5 * MIN);
    store.toggle();

    const paused = view();
    expect(paused.running).toBe(false);
    expect(paused.remainingSec).toBe((DEFAULT_FOCUS_MINUTES - 5) * 60);
    expect(stored(storage, clock.now()).session ?? null).toBeNull();

    clock.advance(20 * MIN);
    expect(view().remainingSec).toBe((DEFAULT_FOCUS_MINUTES - 5) * 60);

    store.toggle();
    const resumed = view();
    expect(resumed.running).toBe(true);
    expect(resumed.remainingSec).toBe((DEFAULT_FOCUS_MINUTES - 5) * 60);
    expect(stored(storage, clock.now()).session?.endsAt).toBe(clock.now() + (DEFAULT_FOCUS_MINUTES - 5) * MIN);
  });

  it("settles on the first read after the app was closed and starts the rest now", () => {
    const storage = new TestStorage();
    const closedAt = 10 * MIN;
    const reopenedAt = closedAt + DEFAULT_FOCUS_MINUTES * MIN + 10 * MIN;
    writeStats(storage, {
      days: {},
      session: startFocus(DEFAULT_FOCUS_MINUTES, closedAt, 0),
    });

    const { clock, view } = makeStore(reopenedAt, storage);
    const v = view();

    expect(v.phase).toBe("short");
    expect(v.running).toBe(true);
    expect(v.remainingSec).toBe(SHORT_BREAK_MINUTES * 60);
    expect(v.sessions).toBe(1);
    expect(v.minutes).toBe(DEFAULT_FOCUS_MINUTES);
    expect(v.cycle).toBe(1);

    /* The rest began when the app woke up, not at the stamp the focus ended on: a break that went off in
       the background would fire an alert the device has no way to have armed. */
    const session = stored(storage, clock.now()).session;
    expect(session?.startedAt).toBe(reopenedAt);
    expect(session?.endsAt).toBe(reopenedAt + SHORT_BREAK_MINUTES * MIN);
    expect(stored(storage, reopenedAt).days[dayKey(reopenedAt)]).toEqual({
      sessions: 1,
      minutes: DEFAULT_FOCUS_MINUTES,
    });
  });

  it("fills the dots and hands the long rest to the fourth session", () => {
    const { storage, store, view } = makeStore();
    for (let i = 0; i < SESSIONS_PER_LONG_BREAK; i++) {
      store.toggle();
      store.skip();
      if (i < SESSIONS_PER_LONG_BREAK - 1) store.skip();
    }

    const v = view();
    expect(v.phase).toBe("long");
    expect(v.running).toBe(true);
    expect(v.totalSec).toBe(LONG_BREAK_MINUTES * 60);
    expect(v.cycle).toBe(SESSIONS_PER_LONG_BREAK);
    expect(v.sessions).toBe(SESSIONS_PER_LONG_BREAK);
    expect(v.minutes).toBe(SESSIONS_PER_LONG_BREAK * DEFAULT_FOCUS_MINUTES);
    expect(stored(storage, 0).days[dayKey(0)]).toEqual({
      sessions: SESSIONS_PER_LONG_BREAK,
      minutes: SESSIONS_PER_LONG_BREAK * DEFAULT_FOCUS_MINUTES,
    });

    store.skip();
    const idle = view();
    expect(idle.phase).toBe("focus");
    expect(idle.running).toBe(false);
    expect(idle.remainingSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
    expect(idle.sessions).toBe(SESSIONS_PER_LONG_BREAK);
  });

  it("credits the day the session ended on, not the day the app woke up", () => {
    const storage = new TestStorage();
    const lateNight = new Date(2027, 0, 5, 23, 50, 0).getTime();
    const { clock, store, view } = makeStore(lateNight, storage);
    store.toggle();
    clock.advance(DEFAULT_FOCUS_MINUTES * MIN + MIN);

    const endedAt = lateNight + DEFAULT_FOCUS_MINUTES * MIN;
    expect(dayKey(endedAt)).toBe("2027-01-06");
    expect(stored(storage, clock.now()).days).toEqual({
      "2027-01-06": { sessions: 1, minutes: DEFAULT_FOCUS_MINUTES },
    });
    expect(view().phase).toBe("short");
    expect(view().sessions).toBe(1);
    expect(view().bars[6].today).toBe(true);
  });
});

describe("the buttons beside the ring", () => {
  it("refuses to book a session that never ran", () => {
    const storage = new TestStorage();
    const { store, view } = makeStore(0, storage);
    store.skip();

    expect(view().sessions).toBe(0);
    expect(view().minutes).toBe(0);
    expect(view().phase).toBe("focus");
    expect(storage.snapshot()[KEYS.pomodoro]).toBeUndefined();
  });

  it("drops the running arm when the length changes and ignores a length it does not offer", () => {
    const { clock, storage, store, view } = makeStore();
    store.toggle();
    clock.advance(2 * MIN);
    store.setPreset(50);

    expect(view().presetMinutes).toBe(50);
    expect(view().running).toBe(false);
    expect(view().remainingSec).toBe(50 * 60);
    expect(view().totalSec).toBe(50 * 60);
    expect(stored(storage, clock.now()).session ?? null).toBeNull();

    store.setPreset(30);
    expect(view().presetMinutes).toBe(50);

    store.toggle();
    expect(view().totalSec).toBe(50 * 60);
  });

  it("sends the ring back to the start without touching the history", () => {
    const storage = new TestStorage();
    const seeded = { "2027-01-01": { sessions: 3, minutes: 75 } };
    writeStats(storage, { days: seeded });
    const { clock, store, view } = makeStore(new Date(2027, 0, 5, 9, 0).getTime(), storage);

    store.toggle();
    clock.advance(4 * MIN);
    store.reset();

    const v = view();
    expect(v.running).toBe(false);
    expect(v.phase).toBe("focus");
    expect(v.remainingSec).toBe(DEFAULT_FOCUS_MINUTES * 60);
    expect(v.sessions).toBe(0);
    expect(stored(storage, clock.now()).days["2027-01-01"]).toEqual(seeded["2027-01-01"]);
  });
});

describe("statistics the device cannot read", () => {
  it("reports them, shows nothing invented, and leaves the bytes alone until asked", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.pomodoro, "{not json");
    const broken = storage.snapshot()[KEYS.pomodoro];

    const { store, view } = makeStore(0, storage);
    expect(view().sessions).toBe(0);
    expect(view().minutes).toBe(0);
    expect(storage.snapshot()[KEYS.pomodoro]).toBe(broken);

    store.toggle();
    expect(storage.snapshot()[KEYS.pomodoro]).not.toBe(broken);
    expect(readStats(storage).status).toBe("ok");
  });

  it("settles an arm it can still see without rewriting the history it cannot", () => {
    const storage = new TestStorage();
    const opened = 40 * MIN;
    const unreadable = JSON.stringify({
      days: { "not-a-day": "also not a day" },
      session: startFocus(DEFAULT_FOCUS_MINUTES, opened, 0),
    });
    storage.setItem(KEYS.pomodoro, unreadable);

    const { clock, store, view } = makeStore(opened + DEFAULT_FOCUS_MINUTES * MIN + MIN, storage);
    const v = view();

    /* The credit is shown because the arm is readable; the bytes stay because a save would drop the days
       the app could not parse, which is the whole reason a corrupt key is not the same as an empty one. */
    expect(v.phase).toBe("short");
    expect(v.sessions).toBe(1);
    expect(storage.snapshot()[KEYS.pomodoro]).toBe(unreadable);
    expect(clock.armed()).toEqual([1_000]);

    store.toggle();
    expect(storage.snapshot()[KEYS.pomodoro]).not.toBe(unreadable);
  });
});
