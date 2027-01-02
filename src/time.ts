/** The clock and the day labels the schedule rows read, with no DOM and no storage.
    These live here because `docs/SPEC.md` §6 names `src/time.ts` as the home of `dayRangeLabel`:
    a row, a template preview and an alert all describe the same days and must not each decide. */

import type { Item } from "./types.ts";

/** Indexed by `daysOfWeek` as the contract numbers it: 0 = Sunday. */
export const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

/** `HH:MM` to minutes past midnight. `src/store.ts` is what rejects a malformed clock, so this stays
    total: a value that cannot be read falls back to the start of the day instead of `NaN`, which would
    otherwise sort a row to no part of the list at all. */
export function toMin(hhmm: string): number {
  const [h, m] = String(hhmm).split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/** Minutes past midnight: the same unit `toMin` puts an `HH:MM` in, so a clock and a row window subtract
    without either side converting. The now-card bar needs it from the outside, and `runningItem` from within. */
export function minuteOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** A row is "đang diễn ra" only while the clock sits inside its `[start, end)`: an activity that finished
    an hour ago is history, and one that starts later is a plan. The alarm switch is not part of this — a
    row whose bell is off is still something its owner is doing right now. */
export function runningItem(items: Item[], now: Date): Item | null {
  const day = now.getDay();
  const minute = minuteOfDay(now);
  const running = items.filter(
    (it) => it.daysOfWeek.includes(day) && toMin(it.startTime) <= minute && minute < toMin(it.endTime),
  );
  return running.sort((a, b) => toMin(a.startTime) - toMin(b.startTime))[0] ?? null;
}

/** Consecutive days merge into one span. A bloc on all seven reads "Mỗi ngày", and a bloc on none
    repeats nothing at all. */
export function dayRangeLabel(days: number[]): string {
  const uniq = [...new Set(days)].sort((a, b) => a - b);
  if (uniq.length === 0) return "Không lặp";
  if (uniq.length === 7) return "Mỗi ngày";

  const runs: number[][] = [];
  for (const day of uniq) {
    const open = runs[runs.length - 1];
    if (open && open[open.length - 1] === day - 1) open.push(day);
    else runs.push([day]);
  }

  /* The week is a loop for the reader: Friday-to-Sunday is one stretch of days, not two. Joining is
     limited to a set that splits in exactly two pieces so a span can never be printed out of order. */
  if (runs.length === 2 && runs[0][0] === 0 && runs[1][runs[1].length - 1] === 6) {
    return `${DAY_LABELS[runs[1][0]]}–${DAY_LABELS[runs[0][runs[0].length - 1]]}`;
  }

  return runs.map((run) => labelRun(run)).join(", ");
}

function labelRun(run: number[]): string {
  const first = DAY_LABELS[run[0]];
  return run.length === 1 ? first : `${first}–${DAY_LABELS[run[run.length - 1]]}`;
}

/** A reminder set to zero is not "before zero minutes", it is on time. The edit sheet hands this
    function a form string, so a numeric string reads the same as the number. */
export function remindText(minutes: number | string): string {
  const value = Number(minutes);
  return value === 0 ? "Đúng giờ" : `Trước ${minutes}p`;
}

/* getDay() indexes the day strip and the editor's own day picker, so the two cannot drift apart. A
   selection still travels as the real getDay() number the data contract stores — 0 is Sunday. */
export const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

const WEEKDAY_FULL = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

const two = (n: number) => String(n).padStart(2, "0");

/** The status-bar clock: hours and minutes only, since a minute is the finest thing the screen shows. */
export function clockStamp(d = new Date()): string {
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** The line under the app name: the weekday spelled out, then the day and the month. */
export function headerDateLine(d = new Date()): string {
  return `${WEEKDAY_FULL[d.getDay()]}, ${two(d.getDate())}/${two(d.getMonth() + 1)}`;
}

/** When a note was last edited. A note is written by hand, so the minute it changed matters less than
    the day it did; the year is left out because a note older than this screen is due a rewrite anyway. */
export function fmtStamp(ts: number): string {
  const d = new Date(ts);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)} · ${two(d.getHours())}:${two(d.getMinutes())}`;
}
