/** The clock and the day labels the schedule rows read, with no DOM and no storage.
    These live here because `docs/SPEC.md` §6 names `src/time.ts` as the home of `dayRangeLabel`:
    a row, a template preview and an alert all describe the same days and must not each decide. */

/** Indexed by `daysOfWeek` as the contract numbers it: 0 = Sunday. */
export const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

/** `HH:MM` to minutes past midnight. `src/store.ts` is what rejects a malformed clock, so this stays
    total: a value that cannot be read falls back to the start of the day instead of `NaN`, which would
    otherwise sort a row to no part of the list at all. */
export function toMin(hhmm: string): number {
  const [h, m] = String(hhmm).split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/** Consecutive days collapse into one span. A bloc on all seven reads "Mỗi ngày", and a bloc on none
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
