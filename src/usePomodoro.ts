import { useMemo, useSyncExternalStore } from "react";
import { DAY_LABELS } from "./time.ts";
import {
  DEFAULT_FOCUS_MINUTES,
  FOCUS_PRESETS,
  SESSIONS_PER_LONG_BREAK,
  applySettle,
  dayKey,
  isElapsed,
  readStats,
  secondsLeft,
  settle,
  startFocus,
  writeStats,
} from "./pomodoro.ts";
import type { StorageLike } from "./store.ts";
import type { PomodoroPhase, RunningSession, StoredPomodoro } from "./types.ts";

/** The clock the timer reads, handed in so the state machine can be scored in the node environment the
    gate runs Vitest in (SPEC §2: no DOM test environment). Nothing in here touches `window`. */
export type PomoClock = {
  now: () => number;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

export type PomoBar = { label: string; minutes: number; today: boolean };

/** Everything the screen prints, derived from the stored arm and the wall clock — never stored itself. */
export type PomoView = {
  presetMinutes: number;
  phase: PomodoroPhase;
  running: boolean;
  remainingSec: number;
  totalSec: number;
  cycle: number;
  sessions: number;
  minutes: number;
  bars: PomoBar[];
};

export type PomoStore = {
  /** The view keeps its object identity until something the screen shows actually changed. */
  snapshot(): PomoView;
  subscribe(listener: () => void): () => void;
  toggle(): void;
  reset(): void;
  skip(): void;
  setPreset(minutes: number): void;
};

export type PomoScreen = {
  view: PomoView;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  setPreset: (minutes: number) => void;
};

const SECOND_MS = 1_000;
const DAY_MS = 86_400_000;
const BAR_DAYS = 7;

/** The dots under the dial: how many sessions of the current set are done. A set reads full while the
    long rest runs, which is the moment the dots earn their keep. */
function cycleDots(completedFocus: number): number {
  const inSet = completedFocus % SESSIONS_PER_LONG_BREAK;
  return inSet === 0 && completedFocus > 0 ? SESSIONS_PER_LONG_BREAK : inSet;
}

/** A new focus continues the count of the day it starts on, which is what decides the next rest. */
function sessionsSoFar(stored: StoredPomodoro, stamp: number): number {
  return stored.days[dayKey(stamp)]?.sessions ?? 0;
}

/**
 * The pomodoro screen's state, kept away from React. `src/pomodoro.ts` owns the rules — what an arm is,
 * when it ends, what earns a credit — and this holds the one arm the device has, whether its clock is
 * advancing, and the bytes under `tempinum:v1:pomodoro`.
 *
 * A stored arm is always a *running* one, because the contract has no paused shape: a pause keeps the
 * remainder here and a resume re-bases the arm around it, so the key never claims a session is still
 * advancing when it is not. Statistics the device cannot read are left alone until a deliberate action,
 * the same rule the schedule follows and for the same reason.
 */
export function createPomodoro(storage: StorageLike, clock: Partial<PomoClock> = {}): PomoStore {
  const now = clock.now ?? Date.now;
  const setTimer = clock.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = clock.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  const read = readStats(storage, now);
  let stored: StoredPomodoro = read.stored;
  let arm: RunningSession | null = stored.session ?? null;
  let running = arm !== null;
  let unreadable = read.status === "corrupt";
  let presetMinutes = arm?.phase === "focus" ? arm.minutes : DEFAULT_FOCUS_MINUTES;
  let remainingSec = arm ? secondsLeft(arm, now()) : presetMinutes * 60;

  const listeners = new Set<() => void>();
  let view: PomoView | null = null;
  let handle: unknown = null;

  function persist(deliberate: boolean) {
    if (unreadable && !deliberate) return;
    unreadable = false;
    writeStats(storage, { days: stored.days, session: running ? arm : null });
  }

  /** The single funnel out of every state change: the beat is re-armed here so no path can leave the
      countdown stopped by forgetting to do it itself, and a store nobody is watching beats for nobody. */
  function schedule() {
    if (handle !== null) {
      clearTimer(handle);
      handle = null;
    }
    if (!running || !arm || listeners.size === 0) return;
    const wait = Math.max(0, Math.min(SECOND_MS, arm.endsAt - now()));
    handle = setTimer(() => {
      handle = null;
      tick();
    }, wait);
  }

  function notify() {
    view = null;
    schedule();
    for (const listener of listeners) listener();
  }

  function tick() {
    if (!running || !arm) return;
    const stamp = now();
    if (isElapsed(arm, stamp)) close(arm, stamp, false);
    else remainingSec = secondsLeft(arm, stamp);
    notify();
  }

  /** The arm is over: credit what it earned, take the next one the rules hand back, and fall to idle
      when they say idle. `skip` runs the same thing a few seconds early — that is the only difference. */
  function close(finished: RunningSession, stamp: number, deliberate: boolean) {
    const ended = { ...finished, endsAt: stamp };
    const done = settle(ended, stamp);
    stored = applySettle(stored, ended, stamp);
    arm = done.session;
    if (arm) {
      remainingSec = secondsLeft(arm, stamp);
    } else {
      running = false;
      remainingSec = presetMinutes * 60;
    }
    stored = { ...stored, session: arm };
    persist(deliberate);
  }

  /* Reopened after the app was closed: an arm whose time came due is settled before the screen reads it,
     so the first frame already shows the rest it flipped into, and that rest counts from now. An arm the
     screen can see is settled even when the history around it cannot be read — the write is what the
     unreadable key protects, not the arithmetic. */
  if (running && arm && isElapsed(arm, now())) close(arm, now(), false);

  function snapshot(): PomoView {
    if (view) return view;
    const stamp = now();
    const today = stored.days[dayKey(stamp)] ?? { sessions: 0, minutes: 0 };
    const bars: PomoBar[] = [];
    for (let back = BAR_DAYS - 1; back >= 0; back--) {
      const at = stamp - back * DAY_MS;
      bars.push({
        label: DAY_LABELS[new Date(at).getDay()],
        minutes: stored.days[dayKey(at)]?.minutes ?? 0,
        today: back === 0,
      });
    }
    view = {
      presetMinutes,
      phase: arm?.phase ?? "focus",
      running,
      remainingSec: arm && running ? secondsLeft(arm, stamp) : remainingSec,
      totalSec: (arm?.minutes ?? presetMinutes) * 60,
      cycle: cycleDots(arm?.completedFocus ?? today.sessions),
      sessions: today.sessions,
      minutes: today.minutes,
      bars,
    };
    return view;
  }

  return {
    snapshot,

    subscribe(listener) {
      listeners.add(listener);
      schedule();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && handle !== null) {
          clearTimer(handle);
          handle = null;
        }
      };
    },

    toggle() {
      const stamp = now();
      if (running) {
        if (arm) remainingSec = secondsLeft(arm, stamp);
        running = false;
      } else if (arm) {
        arm = { ...arm, startedAt: stamp, endsAt: stamp + remainingSec * SECOND_MS };
        running = true;
      } else {
        arm = startFocus(presetMinutes, stamp, sessionsSoFar(stored, stamp));
        running = true;
        remainingSec = arm.minutes * 60;
      }
      stored = { ...stored, session: running ? arm : null };
      persist(true);
      notify();
    },

    reset() {
      arm = null;
      running = false;
      remainingSec = presetMinutes * 60;
      stored = { ...stored, session: null };
      persist(true);
      notify();
    },

    /* Nothing runs, so there is no phase to hand over: the button is inert until an arm exists. The
       reference credits a session from idle, which would let a second press of one button book a
       pomodoro that never happened — recorded as a deliberate departure from `prototype.html:1499`. */
    skip() {
      if (!arm) return;
      close(arm, now(), true);
      notify();
    },

    setPreset(minutes) {
      if (!FOCUS_PRESETS.includes(minutes)) return;
      presetMinutes = minutes;
      arm = null;
      running = false;
      remainingSec = minutes * 60;
      stored = { ...stored, session: null };
      persist(true);
      notify();
    },
  };
}

/** The screen's half of the row: one store for the life of the app, and a view that re-renders on the
    beat the store arms for itself. */
export function usePomodoro(storage: StorageLike): PomoScreen {
  const store = useMemo(() => createPomodoro(storage), [storage]);
  const view = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  return { view, toggle: store.toggle, reset: store.reset, skip: store.skip, setPreset: store.setPreset };
}
