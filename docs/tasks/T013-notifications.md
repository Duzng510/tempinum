# T013 — the arming code writes to the device

Registry row: `docs/TASKS.md` → **T013**. Branch `feat/t013-notifications`, cut from `645232c` (T012, PR #14).

This row is the one that reaches the plugin. T012 decided *what* has to move; this row is the code that
moves it, plus the two screens and the settings buttons that used to announce a sync they never performed.
It also lands `.github/workflows/build-apk.yml`, which the owner delegated in the same message.

## The law this row exists for

`docs/SPEC.md` §6 closes this file on three clauses: the channel exists **before** any bell travels on it,
**every** rejection path is stated, and the two id bands are consumed and never restated. Six exports carry
it, and all but one object are arithmetic that runs in node:

| Export | Contract |
| --- | --- |
| `AlertDevice` | the slice of a device the arming code asks of it: `supportsAlerts`, `createChannel`, `requestPermission`, `readPending`, `cancel`, `arm`. Everything else is a function over this port, which is what lets the whole sync law score in node. |
| `alertsOnDevice` | the one binding that reaches `@capacitor/local-notifications`. Nothing else in `src/` imports the plugin. |
| `bellSpec(entry)` | a planned bell as the device is asked to arm it: the id, the text, `channelId: ALERT_CHANNEL_ID`, and a perpetual weekly `schedule.on` match for the day the bell *rings* (not the row's day) with `allowWhileIdle`. |
| `pendingToArmed(list)` | what the device reports back, read as `AlertEntry[]` so `diffAlerts` can compare field for field. A bell whose time the device will not show is given day `-1`, minute `-1` — a pair no schedule can name — so it is re-armed instead of trusted. |
| `syncScheduleAlerts(device, items)` | channel + permission, read pending, diff, **cancel `diff.cancel` first**, then arm `diff.schedule`, and report `{armed, cancelled, kept, pending}` — or `denied` / `unsupported` with nothing written. |
| `armTestAlert(device, now)` | the reserved test id, once, `TEST_ALERT_DELAY_SECONDS` out, on the same channel. |

Four rules this row had to decide rather than inherit:

- **A weekly bell is armed with a recurring `on` match, not with `at` plus a rescheduler.** The plugin keeps
  an `on` match ringing by itself and re-arms it after it fires, so the app never computes the next
  occurrence and the bell rings with the app closed. `repeats` belongs to `at`, not to `on`, which is why
  the spec test asserts the *absence* of both `every` and a repeat flag.
- **`supportsAlerts` is explicit.** In a browser the plugin answers every call with an empty success, so a
  sync there would report that the schedule agrees when nothing can ring. The port says whether the device
  can ring at all; `unsupported` is a distinct answer from `denied`.
- **The diff is the only write path.** No `cancelAll`, no re-arm of an untouched id, and the reserved ids
  stay out of `cancel` because `diffAlerts` refuses them. The naive reset is not merely slower — it
  silences a running pomodoro.
- **`pendingAfter` is the number a device test measures, not a number this row enforces.** `MAX_ALARMS_PER_DAY`
  stays the only ceiling in the repo; no second constant was added here.

## What landed

| File | Change |
| --- | --- |
| `src/notifications.ts` | the arming code, 179 lines: `AlertDevice`, `alertsOnDevice`, `bellSpec`, `pendingToArmed`, `syncScheduleAlerts`, `armTestAlert`, `ALERT_CHANNEL_LABEL`, `TEST_ALERT_DELAY_SECONDS`. `ALERT_CHANNEL_ID`, `REMIND_ID_OFFSET`, `remindNotificationId` and their tests are untouched from T011. |
| `src/notifications.test.ts` | 41 tests (was 10): a bell of the schedule, what the device reports back, one sync writes the diff in order, the module cannot fall back to the naive reset, the test bell, the screens ask the device |
| `src/App.tsx` | the header chip and the two settings buttons call `syncScheduleAlerts` / `armTestAlert`; the sentences they push are counted from the diff or name the refusal |
| `src/components/SettingsPanel.tsx` | the channel name and the delay read `ALERT_CHANNEL_ID` / `TEST_ALERT_DELAY_SECONDS` instead of their own copies — rendered text identical, no baseline move |
| `.github/workflows/build-apk.yml` | new, on owner delegation: push to `main` + manual, `JAVA_VERSION: '21'`, the Android platform read from `android/variables.gradle`, `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleDebug` → artifact → a job summary that says what a debug APK is |
| `docs/tasks/T013-notifications.md` · `docs/TASKS.md` · `docs/SPEC.md` · `README.md` | this doc, the two registry cells, the closed open items, the status line |

## Failing-first ledger (L04)

The arming tests were written against a module that did not have the functions yet: **27 failed | 12 passed
(39)**, exit 1, logged in `/tmp/t013-red.log`; the 12 that passed are the T011 band and manifest laws, which
this row must not break. After green, each law was seeded with a mutation in `src/notifications.ts`
(`src/App.tsx` / `src/components/SettingsPanel.tsx` for the last two), the suite run, and every file restored
— `md5sum` of the module before and after the sweep is `5d331cf…`, and the suite re-ran 41/41.

| # | Mutation | Failed | Which group caught it |
| --- | --- | --- | --- |
| M1 | arm before cancel | 2 | *cancels the bells it is about to re-arm, and never the other way round* |
| M2 | cancel everything the device holds (the naive reset) | 5 | the untouched-id, neighbour, deletion and reserved-id cases |
| M3 | a second `"tempinum-alerts"` literal at a call site | 1 | *writes the channel name once, at the constant every call reads* |
| M4 | the weekday table starts on Monday | 4 | both midnight-crossing cases and the round trip |
| M5 | the permission answer is ignored during a sync | 1 | *writes nothing and says why when the device refuses to show notifications* |
| M6 | `supportsAlerts` is ignored during a sync | 1 | *writes nothing on a device that cannot ring, which is what a browser preview is* |
| M7 | a pending bell with no visible time reads as Sunday | 1 | *treats a bell whose time it cannot see as one that has to be armed again* |
| M8 | the same, on the minute instead of the day | 1 | the same case |
| M9 | the test bell's delay hardcoded beside the sentence | 1 | *rings the reserved test id a few seconds out* |
| M10 | the channel is never created | 3 | every write path — the channel call has to precede the first bell |
| M11 | `supportsAlerts` is ignored by the test bell | 1 | *refuses to answer that it armed when the device says no* |
| M12 | the header chip back to a sentence it invented | 1 | *presses the calls that reach the device* |
| M13 | the settings sheet back to its own channel literal | 1 | *shows the channel and the delay from the constants that use them* |

No mutant stayed green.

## Measured on this machine (2027-01-02)

- `npm run test` → **13 files / 259 tests** green (was 13 / 228 — 31 tests in this file).
- `npm run typecheck` → exit 0.
- `bash tools/verify.sh`, run after the three commits with a clean tree → `GATE: PASS (10 pass, 0 skip)`,
  exit 0, 161 tracked files. The bundle line is the one this row moves: fonts 101528/110000 · css
  34471/35000 · js 300985/305000 · total 441793/450000 raw B.
- The plugin's own shape, read from `node_modules/@capacitor/local-notifications`, not guessed: the pending
  call is `getPending()` returning `{notifications}`, an entry carries `id`/`title`/`body`/`schedule` and **no
  `channelId`**, `schedule.on` is a `{weekday, hour, minute, second}` match that the Android side treats as
  perpetual and re-arms after it fires, `Weekday.Sunday = 1 … Saturday = 7`, `allowWhileIdle` selects
  `setExactAndAllowWhileIdle`, and exactness is the default unless a bell asks not to be exact.
- The port is not a fiction: `alertsOnDevice` was built and the plugin was imported in node (the probe was
  reverted, `git status` clean). `Capacitor.isNativePlatform()` is `false` there and `getPending()` resolves
  to an empty list, which is exactly the lie `supportsAlerts` exists to refuse.
- Bundle delta against the T012 numbers: css +260 B, js **+17,923 B** — what the Capacitor import costs, since
  the screens now reach the plugin. No cap was changed and none needed changing.
- `.github/workflows/build-apk.yml`: YAML parses, every embedded `run` block passes `bash -n`, and the
  platform step prints `android-37` from `android/variables.gradle` on this checkout.

## The workflow the owner asked for

`docs/SPEC.md` §3 reserves a workflow for the owner to land; the owner's message of 2027-01-02 delegated this
one file to the agent, in the same sentence that asked for the next registry row. What it does and does not
decide:

- **JDK 21 through `JAVA_VERSION`**, the pin §2 names, with `distribution: temurin`. The dev machine runs a
  newer JDK and has no SDK, so the pin is not this machine's version.
- **No build-tools number.** The platform comes from `android/variables.gradle`; the Gradle plugin knows the
  build-tools it asks for and downloads it once the licences are accepted. Restating either here is a second
  copy of a fact the project already owns.
- **Debug only, so no secret is read.** §9 says the release keystore belongs to the row after this one and
  that no workflow consumes the four settled names yet; wiring them here would be an unused variable and an
  unauditable signature path.
- **The debug warning has a home now**: the job writes it into the run summary, which is where someone
  downloading the artifact looks. §9's "where is it written" open item is closed by that decision.
- `paths-ignore` for `docs/**` and top-level markdown is legal on this job and not on the gate one: this
  build is a product, `verify` is the check a PR waits on.

## Owner decisions on this row

- **The six Vietnamese answer sentences are approved verbatim (2027-01-02)** — the owner read the list in the
  PR body and approved all of them unchanged. They are recorded as contract in `docs/SPEC.md` §6 rather than
  left in a pull-request comment, so a later row cannot re-open them by accident. The deleted claim they
  replace — *"Đồng bộ lại báo thức bằng diff thành công."* — announced a write that never happened, which is
  the defect this row exists to remove.
- **The `.github/workflows/build-apk.yml` delegation covers that one file.** §3 still reserves any other
  workflow landing for the owner.
- Two items stayed open because this row refused to invent scope for them. The owner then answered one of
  them: the pomodoro bell (`950`) is **folded into T015** (2027-01-02), and the header chip's static green dot
  is still untouched because moving it is styling on a pinned baseline.

## Not measured

1. **The whole file has never run against Android.** No SDK, no JDK 21 and no device here, so
   `assembleDebug`, the merged manifest, the channel appearing in the system settings, the permission grant,
   a bell surviving Doze and 700 pending alarms in one app are all still device facts. The first push to
   `main` did run `build-apk.yml` and it went **red**: the platform package id this row derived does not
   exist in the SDK repository (API 37 ships as minor packages), so the fix and its proof are recorded in
   `docs/SPEC.md` §9 and landed on the next branch.
2. **`getPending()` on a device.** The field list is read from the plugin's TypeScript and its Android
   implementation; what the plugin actually returns for a bell armed with `on` — including whether `hour` and
   `minute` come back or the entry arrives time-blind — is measured on a phone. The `-1` pair is the guard for
   the second case, not a proof of the first.
3. **The pomodoro bell (id `950`) is still never armed.** §6 describes a session-end re-arm through that id;
   this row did not invent the call, and the owner assigned it to T015 on 2027-01-02.

## Owed to the next row

- The pomodoro alert: `usePomodoro` has to ask for a bell on `RESERVED_NOTIFICATION_IDS.pomodoro` at every
  phase change, and the sentence that promises it must come from the same report. **The owner folded this
  into T015 on 2027-01-02**, so the row that splits the screens also lands the call — it is a clause of T015
  now, not an unowned gap.
- The header chip keeps its static green dot, which claims agreement before anyone presses it. Making it
  reflect the last report is a styling change on a pinned baseline, so it waits for the owner's nod.
- The device checklist sentence *"Đồng bộ lại báo thức"* is now a real button press with a real answer; the
  rest of that checklist (Unrestricted battery, exact-alarm grant) is still only prose until a phone runs it.

## Yellow-light choices

- **`AlertDevice` is a port, not a mock.** The point is not testability for its own sake: jsdom is rejected in
  this repo, so the only way to score a sync law is to make the device an argument. `alertsOnDevice` is
  exported next to it and nothing else touches the plugin.
- **A refusal is a report, not an exception.** `denied` and `unsupported` come back as values so the caller
  picks the sentence; a plugin call that throws is the only exceptional path, and the screens say so in
  Vietnamese rather than going silent.
- **The screens' claims are scored on source text.** Two tests read `src/App.tsx` and
  `src/components/SettingsPanel.tsx`. That is a weak guard against a rewrite and a strong one against a
  regression back to an invented sentence, which is what this row removed.
- **The remind bell's id is derived, the ringing day is not.** `planAlerts` already answers that split; the
  arming code reads `entry.weekday` for the match and `entry.id` for the band, so a lead that crosses
  midnight arms the previous evening under the row's own number.

## Rollback

Delete `.github/workflows/build-apk.yml` and this doc, revert `src/notifications.ts` to its state at
`645232c` (bands and channel name only), drop the new groups from `src/notifications.test.ts`, and restore the
three call sites in `src/App.tsx` and the two literals in `src/components/SettingsPanel.tsx` to what they
were. The T012 → `DONE` flip rides this branch, so a rollback also re-opens that row: it is `DOING` at
`645232c` and PR #14 is where it closed. Re-opening this row puts the workflow back to the owner, since §3
reserves a workflow landing to them and only this delegation overrode that.
