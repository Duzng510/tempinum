/** Turning a schedule into the bells a device should hold, and telling that list apart from what the
    device already holds. The module is arithmetic only: it never touches the plugin, the clock or a
    storage key, so the whole sync law is scoreable in node.

    A sync that cancels every alert and re-arms the schedule from scratch is the bug this file exists to
    make impossible. Android coalesces pending alarms under a per-app ceiling and a re-arm resets what was
    already correct, so one edited row has to travel as one cancel plus one schedule, and every bell that
    did not change has to travel as nothing at all. */

import { notificationId, RESERVED_NOTIFICATION_IDS } from "./store.ts";
import { remindNotificationId } from "./notifications.ts";
import { remindText, toMin } from "./time.ts";
import type { Item } from "./types.ts";

/** One bell, described by everything that decides whether it still has to be re-armed. The device side
    hands back the same shape for what it currently holds, so the two lists compare field for field. */
export type AlertEntry = {
  readonly id: number;
  /** The day the bell actually rings, 0 = Sunday. It is not always the row's own day: a reminder whose
      lead crosses midnight rings on the day before. */
  readonly weekday: number;
  readonly minuteOfDay: number;
  readonly title: string;
  readonly body: string;
};

/** An entry this schedule wants armed, carrying the row it came from so a caller can say which row
    moved without walking back through the items. */
export type PlannedAlert = AlertEntry & {
  readonly itemId: string;
  readonly slotNumber: number;
  readonly bell: "start" | "remind";
};

export type AlertDiff = {
  /** Entries to arm: new, or already armed with a bell that says something else now. */
  readonly schedule: PlannedAlert[];
  /** Ids to cancel: no longer wanted, or wanted again with a different time or text. */
  readonly cancel: number[];
  /** Ids the device may keep exactly as they are. */
  readonly unchanged: number[];
  /** Armed ids this diff refused to touch because the contract reserves them. */
  readonly reserved: number[];
  /** How many schedule bells the device holds once this diff lands — the number any ceiling is judged
      against, counted from the plan rather than from a claim about it. */
  readonly pendingAfter: number;
};

const MINUTES_PER_DAY = 1440;
const RESERVED_IDS = new Set<number>(Object.values(RESERVED_NOTIFICATION_IDS));

/** Every bell the schedule stands for: one at each row's start on each day it repeats, plus one earlier
    when the row asks to be reminded. A row that is switched off or belongs to no day stands for nothing,
    and a zero lead is the start bell itself rather than a second bell at the same minute. */
export function planAlerts(items: readonly Item[]): PlannedAlert[] {
  const plan: PlannedAlert[] = [];
  for (const item of items) {
    if (!item.enabled) continue;
    for (const weekday of new Set(item.daysOfWeek)) {
      const start = toMin(item.startTime);
      plan.push({
        id: notificationId(item.slotNumber, weekday),
        weekday,
        minuteOfDay: start,
        title: item.title,
        body: `${item.startTime}–${item.endTime}`,
        itemId: item.id,
        slotNumber: item.slotNumber,
        bell: "start",
      });
      if (item.remindBeforeMinutes === 0) continue;

      /* The id is the row's own — the band answers to (slot, the day the row repeats on) — while the entry
         carries the day the bell rings. Two rows reminding across the same midnight still get two ids,
         and the row never loses its remind bell when its lead moves into the previous evening. */
      const before = start - item.remindBeforeMinutes;
      const ringDay = (weekday + Math.floor(before / MINUTES_PER_DAY) + 7) % 7;
      plan.push({
        id: remindNotificationId(item.slotNumber, weekday),
        weekday: ringDay,
        minuteOfDay: ((before % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY,
        title: item.title,
        body: `${remindText(item.remindBeforeMinutes)} · ${item.startTime}`,
        itemId: item.id,
        slotNumber: item.slotNumber,
        bell: "remind",
      });
    }
  }
  return plan;
}

/** What to do to the device so it ends up holding exactly `desired`. An entry the device already carries
    with the same time and the same text is left alone, and an armed id the contract reserves for the
    pomodoro or the test button is never cancelled, however little the schedule wants it. */
export function diffAlerts(desired: readonly PlannedAlert[], armed: readonly AlertEntry[]): AlertDiff {
  const wanted = new Map<number, PlannedAlert>();
  for (const entry of desired) wanted.set(entry.id, entry);

  const unchanged: number[] = [];
  const cancel: number[] = [];
  const reserved: number[] = [];
  for (const entry of armed) {
    if (RESERVED_IDS.has(entry.id)) {
      reserved.push(entry.id);
      continue;
    }
    const next = wanted.get(entry.id);
    if (next && sameBell(entry, next)) unchanged.push(entry.id);
    else cancel.push(entry.id);
  }

  const settled = new Set(unchanged);
  const schedule = [...wanted.values()].filter((entry) => !settled.has(entry.id));
  return { schedule, cancel, unchanged, reserved, pendingAfter: settled.size + schedule.length };
}

/** Whether the bell the device holds still says what the row now says. A rename or a moved time has to
    re-arm; a note edit does not, because no part of the bell shows the note. */
function sameBell(held: AlertEntry, wanted: AlertEntry): boolean {
  return (
    held.weekday === wanted.weekday &&
    held.minuteOfDay === wanted.minuteOfDay &&
    held.title === wanted.title &&
    held.body === wanted.body
  );
}
