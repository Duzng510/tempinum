import { describe, expect, it } from "vitest";
import { KEYS } from "./store.ts";
import { TestStorage } from "./testLocalStorage.ts";
import {
  FOCUS_PRESETS,
  LONG_BREAK_MINUTES,
  SESSIONS_PER_LONG_BREAK,
  SHORT_BREAK_MINUTES,
  STATS_WINDOW_DAYS,
  applySettle,
  dayKey,
  isElapsed,
  readStats,
  secondsLeft,
  settle,
  startFocus,
  statsForExport,
  writeStats,
} from "./pomodoro.ts";
import type { RunningSession, StoredPomodoro } from "./types.ts";

const MIN = 60_000;
const DAY = 86_400_000;
const MON_5_30PM = new Date(2027, 0, 25, 17, 30, 0, 0).getTime();
const TUES_11_50PM = new Date(2027, 0, 26, 23, 50, 0, 0).getTime();
const DAY_AFTER_TUES = new Date(2027, 0, 27, 0, 15, 0, 0).getTime();

function focusOf(minutes: number, startedAt = MON_5_30PM, completedFocus = 0): RunningSession {
  return { phase: "focus", minutes, startedAt, endsAt: startedAt + minutes * MIN, completedFocus };
}

describe("the numbers the contract fixes", () => {
  it("are the presets and breaks it names", () => {
    expect(FOCUS_PRESETS).toEqual([15, 25, 50]);
    expect(SHORT_BREAK_MINUTES).toBe(5);
    expect(LONG_BREAK_MINUTES).toBe(15);
    expect(SESSIONS_PER_LONG_BREAK).toBe(4);
    expect(STATS_WINDOW_DAYS).toBe(60);
  });

  it("arms a session on the wall clock, not on a countdown", () => {
    const session = startFocus(25, MON_5_30PM);
    expect(session.phase).toBe("focus");
    expect(session.minutes).toBe(25);
    expect(session.endsAt - session.startedAt).toBe(25 * MIN);
    expect(secondsLeft(session, MON_5_30PM)).toBe(25 * 60);
    expect(secondsLeft(session, MON_5_30PM + 20 * MIN)).toBe(5 * 60);
  });

  it("refuses a preset the app does not offer", () => {
    expect(() => startFocus(30, MON_5_30PM)).toThrow();
  });
});

describe("wall clock advance", () => {
  it("still reads the remaining time after the app was closed", () => {
    const session = focusOf(25);
    expect(isElapsed(session, MON_5_30PM + 10 * MIN)).toBe(false);
    expect(isElapsed(session, MON_5_30PM + 25 * MIN)).toBe(true);
    expect(secondsLeft(session, MON_5_30PM + 90 * MIN)).toBe(0);
  });

  it("credits the finished session and arms a short break", () => {
    const done = settle(focusOf(25), MON_5_30PM + 25 * MIN);
    expect(done.credited).toEqual({ minutes: 25 });
    expect(done.session?.phase).toBe("short");
    expect(done.session?.minutes).toBe(SHORT_BREAK_MINUTES);
  });

  it("arms the break at the moment the app comes back, so it cannot alert on its own", () => {
    const reopened = MON_5_30PM + 40 * MIN;
    const done = settle(focusOf(25), reopened);
    expect(done.session?.startedAt).toBe(reopened);
    expect(done.session?.endsAt).toBe(reopened + SHORT_BREAK_MINUTES * MIN);
  });

  it("takes the long break on every fourth session and a short one otherwise", () => {
    const phases = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
      const done = settle(focusOf(25, MON_5_30PM, n - 1), MON_5_30PM + 25 * MIN);
      return done.session?.phase;
    });
    expect(phases).toEqual(["short", "short", "short", "long", "short", "short", "short", "long"]);
  });

  it("gives the long break fifteen minutes", () => {
    const done = settle(focusOf(50, MON_5_30PM, 3), MON_5_30PM + 50 * MIN);
    expect(done.session?.phase).toBe("long");
    expect(done.session?.minutes).toBe(LONG_BREAK_MINUTES);
    expect(done.credited).toEqual({ minutes: 50 });
  });

  it("returns to idle when a break runs out and credits nothing for it", () => {
    const done = settle(
      { phase: "short", minutes: 5, startedAt: MON_5_30PM, endsAt: MON_5_30PM + 5 * MIN, completedFocus: 2 },
      MON_5_30PM + 5 * MIN,
    );
    expect(done.session).toBeNull();
    expect(done.credited).toBeNull();
  });

  it("leaves a session alone while it is still running", () => {
    const session = focusOf(25);
    const done = settle(session, MON_5_30PM + MIN);
    expect(done.session).toBe(session);
    expect(done.credited).toBeNull();
  });
});

describe("statistics by device-local day", () => {
  it("names a day in local time, not UTC", () => {
    expect(dayKey(TUES_11_50PM)).toBe("2027-01-26");
    expect(dayKey(DAY_AFTER_TUES)).toBe("2027-01-27");
  });

  it("credits a session that crossed midnight to the day it ended", () => {
    const crossed = focusOf(25, TUES_11_50PM);
    const stored = applySettle({ days: {} }, crossed, DAY_AFTER_TUES);
    expect(stored.days["2027-01-27"]).toEqual({ sessions: 1, minutes: 25 });
    expect(stored.days["2027-01-26"]).toBeUndefined();
  });

  it("credits the day the session ended, not the day the app woke up", () => {
    const ends = new Date(2027, 0, 26, 23, 55, 0, 0).getTime();
    const session: RunningSession = { phase: "focus", minutes: 25, startedAt: ends - 25 * MIN, endsAt: ends, completedFocus: 0 };
    const stored = applySettle({ days: {} }, session, ends + 35 * MIN);
    expect(Object.keys(stored.days)).toEqual(["2027-01-26"]);
  });

  it("adds sessions and minutes to a day already there", () => {
    const first = applySettle({ days: {} }, focusOf(25), MON_5_30PM + 25 * MIN);
    const second = applySettle(first, focusOf(50), MON_5_30PM + 90 * MIN);
    expect(second.days[dayKey(MON_5_30PM)]).toEqual({ sessions: 2, minutes: 75 });
  });

  it("keeps the sixtieth day back and drops the sixty-first", () => {
    const today = MON_5_30PM;
    const days: Record<string, { sessions: number; minutes: number }> = {};
    for (let back = 0; back <= 61; back += 1) {
      days[dayKey(today - back * DAY)] = { sessions: 1, minutes: 25 };
    }
    const trimmed = applySettle({ days }, focusOf(25, today, 0), today + 26 * MIN);
    expect(Object.keys(trimmed.days)).toHaveLength(STATS_WINDOW_DAYS);
    expect(trimmed.days[dayKey(today)]).toEqual({ sessions: 2, minutes: 50 });
    expect(trimmed.days[dayKey(today - 59 * DAY)]).toBeDefined();
    expect(trimmed.days[dayKey(today - 60 * DAY)]).toBeUndefined();
  });
});

describe("the pomodoro key", () => {
  it("reads empty when nothing was ever written, and writes no key", () => {
    const storage = new TestStorage();
    expect(readStats(storage, () => 1)).toEqual({ status: "empty", stored: { days: {} } });
    expect(storage.snapshot()).toEqual({});
  });

  it("keeps a running session in the key so the clock survives the app being closed", () => {
    const storage = new TestStorage();
    const session = focusOf(25);
    writeStats(storage, { days: {}, session });
    const read = readStats(storage, () => 1);
    expect(read.status).toBe("ok");
    expect(read.stored.session).toEqual(session);
  });

  it("treats bytes it cannot read as corrupt, leaves them alone and invents no archive key", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.pomodoro, "{oops");
    const read = readStats(storage, () => 1);
    expect(read.status).toBe("corrupt");
    expect(read.stored).toEqual({ days: {} });
    expect(storage.snapshot()).toEqual({ "tempinum:v1:pomodoro": "{oops" });
  });

  it("reports well-formed bytes of the wrong shape the same way", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.pomodoro, '{"days":5}');
    const read = readStats(storage, () => 1);
    expect(read.status).toBe("corrupt");
    expect(read.stored).toEqual({ days: {} });
    expect(storage.snapshot()).toEqual({ "tempinum:v1:pomodoro": '{"days":5}' });
  });

  it("recovers on the next deliberate save", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.pomodoro, "[not,the,shape]");
    readStats(storage, () => 1);
    writeStats(storage, { days: { "2027-01-25": { sessions: 1, minutes: 25 } } });
    const after = readStats(storage, () => 1);
    expect(after.status).toBe("ok");
    expect(after.stored.days["2027-01-25"]?.sessions).toBe(1);
  });
});

describe("the export block", () => {
  it("carries the history but never a running session", () => {
    const stored: StoredPomodoro = { days: { "2027-01-25": { sessions: 2, minutes: 75 } }, session: focusOf(25) };
    const exported = statsForExport(stored);
    expect(Object.keys(exported)).toEqual(["days"]);
    expect(exported.days["2027-01-25"]).toEqual({ sessions: 2, minutes: 75 });
  });

  it("has nothing to say when the history is genuinely empty", () => {
    expect(statsForExport({ days: {} })).toEqual({ days: {} });
    expect(statsForExport({ days: {}, session: null })).toEqual({ days: {} });
  });
});
