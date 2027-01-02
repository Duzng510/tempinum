# T012 — the alert sync is a diff, not a reset

Registry row: `docs/TASKS.md` → **T012**. Branch `feat/t012-alert-diff`, cut from `7604dd5` (T011, PR #13).

This row answers one question: when a schedule changes, what is the smallest set of writes the device has
to take? The answer is the diff — the bells that changed, and nothing else. It changes no screen, no
storage key and no data contract, and it arms nothing: the plugin calls belong to the next row.

## The law this row exists for

`docs/SPEC.md` §7 closes T012 on one clause — *one slot changed → a diff, not a per-entry
cancel-then-schedule*. Two functions carry it, both pure, both scored in node:

| Function | Contract |
| --- | --- |
| `planAlerts(items)` | the bells a schedule stands for: one start bell per row per day it repeats, plus one remind bell when `remindBeforeMinutes` is not zero. A row that is switched off, or belongs to no day, stands for nothing. |
| `diffAlerts(desired, armed)` | `schedule` (new or changed), `cancel` (unwanted or changed), `unchanged`, `reserved`, `pendingAfter`. An entry the device already holds with the same fields is never re-armed. |

Three rules the functions carry that the spec names but no screen enforces yet:

- **The two id bands are consumed, never restated.** The start bell takes
  `notificationId(slotNumber, weekday)` from `src/store.ts`, the remind bell
  `remindNotificationId(slotNumber, weekday)` from `src/notifications.ts`. `src/alertDiff.ts` holds no
  arithmetic of its own about ids, so a change to a band moves one file.
- **A reminder that crosses midnight rings the day before, under the row's own id.** The id answers to
  `(slot, the day the row repeats on)`; the entry's `weekday` answers to the day the bell actually
  sounds, so a row that starts at `00:05` and reminds 10 minutes early is armed for the previous evening
  without colliding with any other row. `remindBeforeMinutes` tops out at 1439, so the shift is at most
  one day.
- **A reserved id is never cancelled.** `950` and `999` come from `RESERVED_NOTIFICATION_IDS` in
  `src/store.ts`. A sync that reaches them would silence a running pomodoro, and the naive
  `cancelAll()` that the diff replaces does exactly that. The ids are reported in `reserved` so the
  caller can say what it left alone.

## What landed

| File | Change |
| --- | --- |
| `src/alertDiff.ts` | new, 127 lines — `AlertEntry`, `PlannedAlert`, `AlertDiff`, `planAlerts`, `diffAlerts` |
| `src/alertDiff.test.ts` | new, 22 tests in five groups: what a schedule arms, the diff leaves what matches, the fields a bell is compared on, the reserved ids, how many bells a booked week holds |
| `docs/SPEC.md` | §9 gains the concurrent pending-alarm ceiling as an open item with the measured worst case |
| `README.md` | the status line records the diff; the data contract gains the sync rules |
| `docs/TASKS.md` | T011 → `DONE` (PR #13, the flip owed by the registry law), T012 → `DOING` |

`src/App.tsx`, `src/components/**`, `android/` and `package.json` are untouched. Nothing imports
`src/alertDiff.ts` yet, the same way nothing imported `src/notifications.ts` when T011 landed it, so the
bundle does not move.

## Failing-first ledger (L04)

The suite was written before the module: `Error: Cannot find module './alertDiff.ts'`, exit 1, no tests
collected. After green, each law was seeded with a one-line mutation in `src/alertDiff.ts`, the suite was
run, and the file was restored (`md5` of the restored module identical to the pre-mutation copy, and the
suite re-ran 22/22 after the sweep).

The first pass left three mutants green, and each one was a missing assertion rather than a redundant
line of code. They are in this ledger as findings.

| # | Mutation | Failed | Which test caught it |
| --- | --- | --- | --- |
| M01 | `sameBell` result ignored — an armed id counts as unchanged whatever it says | 6 | the three field-isolation cases plus the time/rename/text moves |
| M02 | nothing ever counts as unchanged — a full cancel-then-schedule | 8 | *does nothing at all when the device already holds the plan* and the other untouched-id cases |
| M03 | reserved-id guard removed | 2 | *never cancels the reserved pomodoro and test ids*, *leaves a reserved id out of the count it reports as the plan* |
| M04 | `ringDay = weekday` (no midnight shift) | 1 | *rings a remind that crosses midnight on the day before, under the row's own id* |
| M05 | no `new Set` over `daysOfWeek` | 1 | *counts a day listed twice in the row as one day* |
| M06 | a zero lead arms a remind bell anyway | 7 | the per-day counts, the sample-schedule count, both remind-transition cases |
| M07 | `enabled` ignored | 2 | *arms nothing for a row whose alarm is off…*, the sample-schedule count |
| M08 | remind bell through the start band | 17 | almost every case — the bands collapse into one id per `(slot, weekday)` |
| M09 | `body` not compared | **0 on the first pass** → 1 after the fix | see the finding below |
| M10 | `title` not compared | 1 | *re-arms a renamed row but not one whose note changed* |
| M11 | `minuteOfDay` not compared | **0 on the first pass** → 1 after the fix | see the finding below |
| M12 | `weekday` not compared | **0 on the first pass** → 1 after the fix | see the finding below |
| M13 | every planned entry is scheduled even when untouched | 8 | the untouched-id and fixed-point cases |
| M14 | `pendingAfter` counted from `schedule` only | 3 | the deletion, the empty-diff and the reserved-count cases |

**The three green mutants and what they changed.** The bell text carries the clock (`06:00–06:45`,
`Trước 10p · 06:00`), so a row whose time moved was re-armed *through its text*, and dropping the
`minuteOfDay` or `weekday` comparison stayed green. That is a masked guard, not a spare one: the day the
notification wording stops embedding the time, a moved bell would silently keep ringing at its old minute.
The fix was to test the seam instead of the convenience — a group that hands `diffAlerts` a device state
differing in exactly one field, which is what the module is compared against in production and what
M09/M11/M12 now go red on.

## Measured on this machine (2027-01-02)

- `npm run test` → **13 files / 228 tests** green (was 12 / 206 — this row adds one file and 22 tests).
- `npm run typecheck` → exit 0.
- `bash tools/verify.sh`, run after both commits with a clean tree → `GATE: PASS (10 pass, 0 skip)`, exit
  0, 159 tracked files, bundle unchanged at fonts 101528 · css 34211 · js 283062 · total 423610 raw B —
  the same four numbers T011 measured, which is the proof nothing imports this module yet.
- The fully booked week the spec asks T012 to reconcile: `planAlerts` over 50 rows on all seven days with
  a reminder each is **700 entries, 700 distinct ids**, and `diffAlerts(plan, []).pendingAfter` reports the
  same 700. `MAX_ALARMS_PER_DAY × 7` is the same number from the other side, so the per-day ceiling and
  the week's pending total cannot drift apart unnoticed.
- Both built-in timetables applied together plus every free slot filled stays inside
  `MAX_ALARMS_PER_DAY` on all seven days, and the highest id it produces is `remindNotificationId(49, 6)`.
- Sample schedule: 53 bells, hand-counted per day as `2, 9, 11, 7, 11, 9, 4` — the row the test pins.

## Not measured

1. Whether Android accepts 700 pending alarms for one app. The figure commonly put around 500 is a
   device fact, not a repo constant; no file here encodes it. Settled on a phone, or by the row ceiling
   in `src/store.ts` changing — recorded as an open item in `docs/SPEC.md` §9.
2. That `LocalNotifications.pending()` really returns the fields `AlertEntry` is built from. The shape is
   a contract for the arming row, unread against the plugin until it runs on a device.
3. Any alert ringing, the channel being created first, the permission grant, and `allowWhileIdle` through
   Doze — unchanged from the T011 list, all device-side.

## Owed to the next row

- Map `pending()` → `AlertEntry[]`, then `planAlerts(items)` → `diffAlerts`, then `cancel(diff.cancel)`
  **before** scheduling `diff.schedule`, then re-read. No `cancelAll()` anywhere on that path.
- Pass `ALERT_CHANNEL_ID` and arm from `weekday` + `minuteOfDay`; no id, channel or ceiling literal at a
  call site, and no second ceiling beside `MAX_ALARMS_PER_DAY`.
- The `pendingAfter` number is what a device test measures against Android's own limit; if the phone
  disagrees, the constant that changes is in `src/store.ts`.
- Wire the two places the UI claims a sync happened (`src/App.tsx`: the header chip and
  *Đồng bộ lại báo thức*). Both push a hand-written toast today. The toast copy that reports a diff —
  how many bells moved — needs the owner's nod, as any new Vietnamese sentence does.

## Yellow-light choices

- **The bell text is built here.** `title` is the row's title; `body` is the row's window for a start
  bell and `remindText(lead) · startTime` for a remind bell, reusing the Vietnamese helper `src/time.ts`
  already owns. The row's `note` is deliberately not shown, which is what makes *a note edit leaves the
  bells alone* true. New wording is one line in `src/alertDiff.ts`.
- **`pendingAfter` counts schedule bells only.** The reserved ids a device also holds travel in
  `reserved`, so the two populations cannot be added up by accident.

## Rollback

Delete `src/alertDiff.ts`, `src/alertDiff.test.ts` and this doc, revert the `docs/SPEC.md` §9 row, the
two `README.md` sentences and the `docs/TASKS.md` cells to their state at `7604dd5`. The T011 → `DONE`
flip rides this branch, so a rollback also re-opens that row: it is `TODO` at `7604dd5` and PR #13 is
merged, so the flip is re-landable by hand in one cell.
