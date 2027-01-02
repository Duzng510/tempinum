# tempinum

Weekly recurring schedule + Pomodoro that runs offline on Android. Reminders fire even when the app is closed: alerts are scheduled through `@capacitor/local-notifications`; the app never watches the clock.

Single user, local only. Data lives in the device's `localStorage`; the only way out is a JSON export. No login, no account, no cloud.

**Status:** through T013, with T014 on its branch — the schedule, notes and pomodoro screens read the device store (`src/store.ts`, `src/notes.ts`, `src/pomodoro.ts`, `src/usePomodoro.ts`); `src/mock.ts` is deleted. `src/syncGuard.ts` is written and under test, but no screen calls it yet. From T011 the Android shell is committed (`android/`, `capacitor.config.ts`, the manifest permissions and the two notification id bands). From T012 the alert sync is a diff (`src/alertDiff.ts`, under test): one changed row re-arms that row's bells and leaves every other armed bell exactly as it is. From T013 `src/notifications.ts` writes that diff to the device, the settings buttons report what actually moved, and `.github/workflows/build-apk.yml` builds the debug APK that CI now hands back as an artifact. From T014 the screens speak one eight-role type scale declared in `src/index.css` and the gate scores it — no text size outside the roles, no dead `leading-*`/`tracking-*` beside one, every form `noValidate`, and the six surface tones monotonic in luminance in both themes — with the theme choice persisted in `src/appearance.ts`. Whether a bell rings on a phone is still **not measured** — no device, no SDK here. Features land in roadmap order: `docs/TASKS.md`, spec in `docs/SPEC.md`.

## Requirements

- Node.js 22.12+ (CI runs 24) and npm.
- Android build (from T011): Android SDK + JDK 21 (`build-apk.yml` pins `JAVA_VERSION` in CI and writes what a debug APK is into the run summary of every build).

## Quickstart

```sh
npm ci             # install from the committed lockfile
npm run dev        # Vite dev server
npm run build      # production build -> dist/
npm run typecheck  # tsc --noEmit
npm run test       # vitest run (environment: node; jsdom is rejected by design)
```

Check command — the single gate, added by T002: `bash tools/verify.sh`.

## Data contract

Copyable without reading `src/`. Types live in `src/types.ts`; the three item limits are declared once in `src/store.ts` (T006).

### Storage keys (`localStorage`)

| Key | Content |
| --- | --- |
| `tempinum:v2:items` | main schedule — array of `Item` |
| `tempinum:v1:items` | legacy schedule — read-only source for the v1 -> v2 migration |
| `tempinum:v1:notes` | notes — array of `Note` |
| `tempinum:v1:pomodoro` | pomodoro statistics |
| `tempinum:v1:theme` | `auto` \| `light` \| `dark` (default `auto`) |
| `tempinum:v2:items:corrupt:<ts>` | archived undecodable bytes (items) |
| `tempinum:v1:notes:corrupt:<ts>` | archived undecodable bytes (notes) |

### Item

| Field | Type | Rule |
| --- | --- | --- |
| `id` | string | unique |
| `slotNumber` | integer | 0-49, unique — seeds notification IDs |
| `title` | string | <= 120 characters |
| `daysOfWeek` | integer[] | 0 = Sunday ... 6 = Saturday |
| `startTime` | string | `HH:MM` (24h) |
| `endTime` | string | `HH:MM` (24h) |
| `remindBeforeMinutes` | integer | 0-1439 (0 reads "Đúng giờ") |
| `note` | string | <= 500 characters |
| `enabled` | boolean | |
| `colorId` | integer | 0-7, index into the fixed 8-colour palette |
| `group` | string | free-form, <= 24 characters; empty = uncategorised |

Limits declared once in `src/store.ts`: title 120, note 500, group 24.

### Notification ID formula

`1000 + slotNumber * 10 + weekday` (weekday 0-6).

Reserved IDs: `999` = test button, `950` = pomodoro. Neither reserved ID may be produced by the slot formula.

The formula cannot collide for `0 <= weekday <= 6` and `slotNumber >= 0` — validation happens in the input parser, the arithmetic is not patched. The schedule holds at most **50 rows** (owner, 2027-01-02); numbered from 0, that is `slotNumber` **0-49**, declared as `MAX_ITEMS` and `MAX_SLOT_NUMBER = MAX_ITEMS - 1` in `src/store.ts`. A row outside 0-49 is re-assigned like a missing one, never dropped. The formula covers `1000..1496`, which is the **start bell only**: the remind-before bell of the same row needs its own disjoint band, because the id names a *(slot, weekday)* pair and one shared id would make the two bells overwrite each other — the band is framed at T011, written in `src/notifications.ts` as `REMIND_ID_OFFSET` and armed from it since T013. Alerts per day: **100** (`MAX_ALARMS_PER_DAY` in `src/store.ts`, 50 rows x at most two bells each) — a single constant, chosen to stay clear of Android's concurrent-alarm ceiling and re-tuned on a real device if it disagrees.

### Alert sync (diff)

`planAlerts(items)` expands a schedule into the bells it stands for, and `diffAlerts(desired, armed)` compares that with what the device already holds. The rules are part of the contract, not of a screen:

- A row arms one start bell per day it repeats on, plus one remind bell when `remindBeforeMinutes > 0`. A row that is switched off, or has no day, arms nothing.
- The remind bell keeps the **row's** id (`remindNotificationId(slotNumber, weekday)`) and carries the day it actually rings, which is the day before when the lead crosses midnight. A reminder of 0 is the start bell, never a second bell in the same minute.
- A bell is re-armed only when a field it is armed from moved: `weekday`, `minuteOfDay`, `title` or `body`. Same fields -> the id is left armed and untouched, so editing one row never cancels the rest.
- `999` and `950` are never cancelled or re-armed by a sync. A "resync everything" that reaches them would silence a running pomodoro.
- `pendingAfter` is how many schedule bells the device holds after the diff lands. A fully booked week is 700 (`MAX_ALARMS_PER_DAY * 7`), which is the number Android's own concurrent-alarm limit has to be measured against.

### Arming on the device

`src/notifications.ts` is the only file that touches `@capacitor/local-notifications`; the sync law is written against a device port, so the whole path runs in a test without a phone.

- The channel `tempinum-alerts` is created, and the notification permission asked, at the head of every write — neither is durable, and a bell on a channel that was never created is dropped without an error.
- A schedule bell is armed as a weekly `on` match (`weekday` + `hour` + `minute`) with `allowWhileIdle`, not as a one-shot timestamp the app has to keep pushing forward: the plugin re-arms a match of its own, which is what lets a bell ring with the app closed.
- A sync cancels the ids it is about to re-arm **before** arming them, and never calls the cancel-everything form: that one would silence the reserved pomodoro bell.
- Every refusal is a sentence, not a silence: `unsupported` (a browser preview has nothing to ring), `denied` (the grant is missing), and a plugin failure each say why nothing was armed. A sync that moved nothing says the schedule already agrees.
- The test bell is the reserved `999`, `TEST_ALERT_DELAY_SECONDS` after the press, once, on the same channel.

### Migration v1 -> v2

Read `tempinum:v1:items`, fill `colorId = 0` and `group = ""`, write to `tempinum:v2:items`. The v1 key is never touched, so `slotNumber` and the alert schedule stay intact.

### Corrupt is not empty

Bytes the app cannot decode (broken JSON, value not an array, row failing the schema) are reported as corrupt, not empty: the surviving part is still shown, nothing is written back, and the original bytes are copied to `...:corrupt:<timestamp>`. Auto-save resumes on the next deliberate user action; the toast names the archive key. A key that was never written = empty schedule, which is valid.

### Export / import JSON — `version: 4`

```json
{
  "app": "tempinum",
  "version": 4,
  "items": [],
  "notes": [],
  "pomodoro": { "days": { "YYYY-MM-DD": { "sessions": 0, "minutes": 0 } } }
}
```

- Top-level metadata: `"app": "tempinum"` and `"version": 4`; blocks: `items`, `notes`, `pomodoro`.
- A file without `app` is rejected — not a soft warning.
- Import still accepts v1/v2/v3 files. Missing `notes` key -> device notes stay untouched; `"notes": []` -> notes are deleted deliberately.
- `pomodoro` is read the same way and written as absent (not `null`) when there is nothing to say; `"days": {}` is a genuinely empty history.
- Import restores schedule + notes but leaves the device's pomodoro statistics intact. A running pomodoro never travels in a file (`endsAt` is an absolute stamp from another machine) — the toast says so.
- `"items": []` is a backup of a cleaned schedule and restores exactly that. A file whose rows are all invalid is rejected (importing it would be a wipe).
- Missing or duplicate `slotNumber` is re-assigned; duplicate `id` gets a new id; the import reports how many were re-assigned.
- Eight sample items load only when neither items key has ever existed — deleting all items never re-seeds. The eight are the rows the pinned prototype ships (`docs/ui/prototype.html:906-913`, `slotNumber` 1-8).

### Note

Shape: `{ id, text, createdAt, updatedAt, pinned }`. `text` cap 500 (same as an item note). An empty note is never saved. `updatedAt` is never earlier than `createdAt`; both stamps are clamped into the range a `Date` can represent.

Order: pinned first, then most recently updated — in the panel, in the key, and in the export file. Notes are not linked to items and take no part in the v1 -> v2 migration.

## Configuration

No environment variables, no accounts, no cloud. Runtime state is the `localStorage` keys above; theme preference lives in `tempinum:v1:theme` (`auto` | `light` | `dark`). A press on the Settings screen is the only thing that writes it, and a read never does, so a device nobody configured holds no value and follows the system until the owner says otherwise (`src/appearance.ts`). Anything unrecognised falls back to `auto`.

## Check command

`bash tools/verify.sh` — single gate (added by T002). CI runs the same script as the required check `verify`.

## Licence

All Rights Reserved. See `LICENSE`.
