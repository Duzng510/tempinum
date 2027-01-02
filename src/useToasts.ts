import { useSyncExternalStore, useMemo, useState } from "react";
import { MAX_TOASTS, TTL_MS, clampResume } from "./toastDrag.ts";

export type ToastTone = "info" | "success" | "warning";

/** A card is lines rather than one string because several warnings about the same act belong on one card. */
export type Toast = { id: string; lines: string[]; tone: ToastTone };

/** `held` travels with the card so the countdown bar can stop in the same frame the timer does. */
export type ToastView = Toast & { held: boolean };

/** The clock the queue reads. A caller may hand it a counted clock, which is how the countdown gets
    scored in the node environment the gate runs Vitest in (SPEC §2: no DOM test environment). */
export type ToastClock = {
  now: () => number;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

export type ToastQueue = {
  /** The array identity changes only when the stack changed, which is what the hook's store needs. */
  snapshot(): ToastView[];
  subscribe(listener: () => void): () => void;
  push(lines: string | string[], tone?: ToastTone): void;
  dismiss(id: string): void;
  hold(id: string): void;
  release(id: string): void;
};

type Entry = { view: ToastView; remainingMs: number; startedAt: number; handle: unknown };

let cardSeq = 0;

/** The whole stack rule, kept away from React: at most three cards, the oldest giving up its place, one
    countdown per card that a hold can stop and start again with exactly the time that remained. */
export function createToastQueue(clock: Partial<ToastClock> = {}): ToastQueue {
  const now = clock.now ?? Date.now;
  const setTimer = clock.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = clock.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  const entries: Entry[] = [];
  const listeners = new Set<() => void>();
  let views: ToastView[] = [];

  const notify = () => {
    views = entries.map((e) => e.view);
    for (const listener of listeners) listener();
  };

  const find = (id: string) => entries.find((e) => e.view.id === id);

  const disarm = (e: Entry) => {
    if (e.handle === null) return;
    clearTimer(e.handle);
    e.handle = null;
  };

  const remove = (e: Entry) => {
    const index = entries.indexOf(e);
    if (index === -1) return;
    disarm(e);
    entries.splice(index, 1);
    notify();
  };

  const arm = (e: Entry, ms: number) => {
    disarm(e);
    e.remainingMs = ms;
    e.startedAt = now();
    e.handle = setTimer(() => {
      e.handle = null;
      remove(e);
    }, ms);
  };

  return {
    snapshot: () => views,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    push(lines, tone = "info") {
      const entry: Entry = {
        view: { id: `t-${(cardSeq += 1)}`, lines: Array.isArray(lines) ? lines : [String(lines)], tone, held: false },
        remainingMs: TTL_MS,
        startedAt: now(),
        handle: null,
      };
      entries.push(entry);
      arm(entry, TTL_MS);
      while (entries.length > MAX_TOASTS) remove(entries[0] as Entry);
      notify();
    },

    dismiss(id) {
      const entry = find(id);
      if (entry) remove(entry);
    },

    /** Idempotent on purpose: a card already under a finger must not pay for the same second twice. */
    hold(id) {
      const entry = find(id);
      if (!entry || entry.view.held) return;
      disarm(entry);
      entry.remainingMs = clampResume(entry.remainingMs - (now() - entry.startedAt));
      entry.view = { ...entry.view, held: true };
      notify();
    },

    release(id) {
      const entry = find(id);
      if (!entry || !entry.view.held) return;
      entry.view = { ...entry.view, held: false };
      arm(entry, clampResume(entry.remainingMs));
      notify();
    },
  };
}

/** The app-side shape: the queue plus the cards it is showing right now. */
export type Toasts = ToastQueue & { toasts: ToastView[] };

export function useToasts(): Toasts {
  const [queue] = useState(() => createToastQueue());
  const toasts = useSyncExternalStore(queue.subscribe, queue.snapshot, queue.snapshot);
  return useMemo(() => ({ ...queue, toasts }), [queue, toasts]);
}
