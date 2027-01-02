import { KEYS, isRecord, type StorageLike } from "./store.ts";
import type { PomodoroDay, PomodoroStats, RunningSession, StoredPomodoro } from "./types.ts";

export const FOCUS_PRESETS = [15, 25, 50];

/** The length the screen opens on when the device has no session to answer for. The reference starts
    here too, and the number is a member of `FOCUS_PRESETS` rather than a fourth value. */
export const DEFAULT_FOCUS_MINUTES = 25;

export const SHORT_BREAK_MINUTES = 5;
export const LONG_BREAK_MINUTES = 15;
export const SESSIONS_PER_LONG_BREAK = 4;
export const STATS_WINDOW_DAYS = 60;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const PHASES = ["focus", "short", "long"] as const;

export type SettleResult = {
  session: RunningSession | null;
  credited: { minutes: number } | null;
};

/** The clock this module reads is always the wall clock passed in, so a session keeps running while
    the app is closed and the first call after a reopen sees the truth. */
export function startFocus(minutes: number, now: number, completedFocus = 0): RunningSession {
  if (!FOCUS_PRESETS.includes(minutes)) {
    throw new Error(`unknown pomodoro preset: ${minutes}`);
  }
  return { phase: "focus", minutes, startedAt: now, endsAt: now + minutes * MINUTE_MS, completedFocus };
}

export function secondsLeft(session: RunningSession, now: number): number {
  return Math.max(0, Math.ceil((session.endsAt - now) / 1000));
}

export function isElapsed(session: RunningSession, now: number): boolean {
  return now >= session.endsAt;
}

/** A focus that finished arms its break *now*: a break that began while the app was off must not go
    off on its own, and an alert armed at a stamp in the past would do exactly that. */
export function settle(session: RunningSession, now: number): SettleResult {
  if (now < session.endsAt) return { session, credited: null };
  if (session.phase !== "focus") return { session: null, credited: null };

  const completedFocus = session.completedFocus + 1;
  const long = completedFocus % SESSIONS_PER_LONG_BREAK === 0;
  const minutes = long ? LONG_BREAK_MINUTES : SHORT_BREAK_MINUTES;
  return {
    session: {
      phase: long ? "long" : "short",
      minutes,
      startedAt: now,
      endsAt: now + minutes * MINUTE_MS,
      completedFocus,
    },
    credited: { minutes: session.minutes },
  };
}

export function dayKey(ms: number): string {
  const stamp = new Date(ms);
  const month = String(stamp.getMonth() + 1).padStart(2, "0");
  const day = String(stamp.getDate()).padStart(2, "0");
  return `${stamp.getFullYear()}-${month}-${day}`;
}

function dropOldDays(days: Record<string, PomodoroDay>, now: number): Record<string, PomodoroDay> {
  const floor = dayKey(now - (STATS_WINDOW_DAYS - 1) * DAY_MS);
  const kept: Record<string, PomodoroDay> = {};
  for (const [key, value] of Object.entries(days)) {
    if (key >= floor) kept[key] = value;
  }
  return kept;
}

/** A session belongs to the day it *ended* on, which is not necessarily the day the app woke up and
    noticed. Breaks earn nothing: only focus minutes are counted. */
export function applySettle(stored: StoredPomodoro, session: RunningSession, now: number): StoredPomodoro {
  const done = settle(session, now);
  const days = dropOldDays({ ...stored.days }, now);
  if (!done.credited) return { ...stored, days };

  const key = dayKey(session.endsAt);
  const day = days[key] ?? { sessions: 0, minutes: 0 };
  days[key] = { sessions: day.sessions + 1, minutes: day.minutes + done.credited.minutes };
  return { ...stored, days };
}

export type StatsRead = { status: "empty" | "ok" | "corrupt"; stored: StoredPomodoro };

function readDay(value: unknown): PomodoroDay | null {
  if (!isRecord(value)) return null;
  const { sessions, minutes } = value;
  if (!Number.isInteger(sessions) || (sessions as number) < 0) return null;
  if (!Number.isInteger(minutes) || (minutes as number) < 0) return null;
  return { sessions: sessions as number, minutes: minutes as number };
}

function readSession(value: unknown): RunningSession | null {
  if (!isRecord(value)) return null;
  const { phase, minutes, startedAt, endsAt, completedFocus } = value;
  if (typeof phase !== "string" || !PHASES.includes(phase as (typeof PHASES)[number])) return null;
  if (!Number.isFinite(minutes) || (minutes as number) <= 0) return null;
  if (!Number.isFinite(startedAt) || !Number.isFinite(endsAt)) return null;
  if ((startedAt as number) > (endsAt as number)) return null;
  if (!Number.isInteger(completedFocus) || (completedFocus as number) < 0) return null;
  return {
    phase: phase as RunningSession["phase"],
    minutes: minutes as number,
    startedAt: startedAt as number,
    endsAt: endsAt as number,
    completedFocus: completedFocus as number,
  };
}

/** The contract names an archive key for the schedule and for notes only, so unreadable statistics are
    reported and left in place rather than copied somewhere new. The next deliberate save repairs them. */
export function readStats(storage: StorageLike, _now: () => number = Date.now): StatsRead {
  const raw = storage.getItem(KEYS.pomodoro);
  if (raw === null) return { status: "empty", stored: { days: {} } };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "corrupt", stored: { days: {} } };
  }
  if (!isRecord(parsed) || !isRecord(parsed.days)) return { status: "corrupt", stored: { days: {} } };

  const days: Record<string, PomodoroDay> = {};
  let broken = false;
  for (const [key, value] of Object.entries(parsed.days)) {
    const day = readDay(value);
    if (day === null) broken = true;
    else days[key] = day;
  }
  if (parsed.session === undefined || parsed.session === null) {
    return { status: broken ? "corrupt" : "ok", stored: { days } };
  }
  const session = readSession(parsed.session);
  if (session === null) return { status: "corrupt", stored: { days } };
  return { status: broken ? "corrupt" : "ok", stored: { days, session } };
}

export function writeStats(storage: StorageLike, stored: StoredPomodoro): void {
  const shape: { days: Record<string, PomodoroDay>; session?: RunningSession } = { days: stored.days };
  if (stored.session) shape.session = stored.session;
  storage.setItem(KEYS.pomodoro, JSON.stringify(shape));
}

/** A running session never travels with a file: its `endsAt` is an absolute stamp on another machine. */
export function statsForExport(stored: StoredPomodoro): PomodoroStats {
  return { days: stored.days };
}
