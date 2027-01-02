# T011 — the Android shell, three alert declarations, one second id band

Registry row: `docs/TASKS.md` → **T011**. Branch `feat/t011-android-shell`, cut from `879d537` (T010.1, PR #12) and carrying the debt commit `24f32e6` before any of this row's work.

This row lands the artifact the notifications stretch was missing: a committed `android/` project, the manifest permissions the alert path needs, and the id band that keeps a row's two bells from erasing each other. It changes no screen and no data contract.

## Owner rulings that steer this row (2027-01-02)

| # | Ruling | What it decided |
| --- | --- | --- |
| (a) | **A** — build without the SDK | `SPEC:245` claims T011 needs the Android SDK + JDK 21, but `SPEC:239`'s three acceptance clauses do not: reading the CLI showed `cap add android` is a template extraction, `copy`/`update` spawn no process, and `createLocalProperties` only fires when a macOS SDK path exists. The row runs on this machine; gradle and device work stay unmeasured. |
| (b) | **B** — block the merged permission | `@capacitor/local-notifications` declares `SCHEDULE_EXACT_ALARM` in its own library manifest, so declaring only `USE_EXACT_ALARM` would still ship a revocable permission. The app manifest now removes it with `tools:node="remove"`. |
| (c) | **A** — open `src/notifications.ts` early | The file holds the two-band constants and the pure mapping only, under the same nod the owner gave `src/theme.ts` at T010. `REMIND_ID_OFFSET = 1000` is fixed here so T013 inherits a decided range instead of choosing one. |
| (d) | **Out of scope** — `.github/workflows/build-apk.yml` | §5, §7 and `AGENTS.md` all name it and it is the premise of the `USE_EXACT_ALARM` choice, but it does not exist: `workflows/` holds `gate.yml` only. §3 reserves a workflow for the owner, so **the owner creates it**; the gap is recorded in `docs/SPEC.md` §9. |

## What landed

| File | Change |
| --- | --- |
| `capacitor.config.ts` | new, 11 lines — exactly `appId` / `appName` / `webDir`, no `server` block |
| `android/` | new, **53 files / 294,322 B** — the Capacitor 9 template, package renamed to `com.duzng.tempinum` |
| `android/app/src/main/AndroidManifest.xml` | +10 lines — `xmlns:tools` on `<manifest>`, `POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `tools:node="remove"` on the plugin's `SCHEDULE_EXACT_ALARM`, and the API 31–32 note |
| `src/notifications.ts` | new, 15 lines — `ALERT_CHANNEL_ID`, `REMIND_ID_OFFSET`, `remindNotificationId` |
| `src/notifications.test.ts` | new, 109 lines — 10 tests: 6 for the band, 4 for the manifest |
| `tsconfig.json` | `include` gains `capacitor.config.ts` — the root config was never typechecked before |
| `docs/SPEC.md` | §3 file owners, §6 data contract + §6 notifications, §9 two rows settled / added |
| `README.md` | the status line stops claiming there is no Android shell |

Nothing under `src/components/`, no storage key, no schema change, no dependency added (`@capacitor/*` were pinned in `package.json` long before this row).

## Failing-first ledger

Every law below was watched red before it was green, and re-reddened with a seeded mutation after, then restored byte-identically.

| Law | Red, before the code existed | Mutation after green | Result |
| --- | --- | --- | --- |
| Remind band = start band + one offset, disjoint, reserved ids unreachable, 100 ids per booked day | `Cannot find module './notifications.ts'` — exit 1, 0 tests collected | `REMIND_ID_OFFSET = 0` | **4 of 6 failed.** The fifth case, "still cannot reach the two reserved ids", stayed green on purpose: offset 0 *is* the start band, which the store suite already proves clears 999/950. Recorded as a limit of the mutation, not a passing law. |
| Manifest: two permissions, one exact-alarm grant, the remove marker, the tools namespace | 4 failed / 6 passed against the untouched template | delete the `USE_EXACT_ALARM` tag · `tools:node="remove"` → `"replace"` · delete `xmlns:tools` | **2 / 2 / 1 failures.** Restored file md5 `97bd6c3bfd7d5e9bf927934db654d328`, module md5 `20cbfa1f70dc454c12a0c48f4e6f4e0d`. |

**The grep footgun the owner warned about is real and this run measured it.** After deleting the `USE_EXACT_ALARM` element, the string `USE_EXACT_ALARM` still occurred **once** in the file — inside the XML comment explaining the choice. A raw "the manifest must not contain X" assertion would have stayed green on a broken manifest. `permissionTags()` therefore matches `<uses-permission …>` elements and reads attributes off the tag, so comments and the removing line cannot vote.

## Measured scaffold facts (offline, this machine)

- `npm run build` → exit 0; `npx cap add android` → exit 0 in ~74 ms, pure template extraction, no network.
- **No `android/local.properties` was created** — the CLI writes it only when `~/Library/Android/sdk` exists, so this Linux run produced no machine path in the tree. Confirmed by `ls` and by the gate's secret scan.
- The app package was renamed by the scaffold: `android/app/src/main/java/com/duzng/tempinum/MainActivity.java`.
- `npx cap sync android` → exit 0, run **after** the manifest edit; it copies `dist/` into `android/app/src/main/assets/public` (12 files) and rewrites the generated config, and the template's own `android/.gitignore` keeps every one of those artifacts out of the index — **53 files** are what a commit actually takes.
- The emitted `android/app/src/main/assets/capacitor.config.json` holds exactly `appId`, `appName`, `webDir`: no `server.url`, so the WebView loads the bundled assets and keeps working offline.
- Full suite: **12 files / 206 tests** green (was 11 / 196 — this row adds one file and ten tests). `npm run typecheck` exit 0 with the root config now in `include`.

## Not measured (SPEC §1 step 5 — the law, not an excuse)

The dev machine is JDK **27.0.1.1** with **no** Android SDK, `adb`, `sdkmanager`, `gradle`, `avdmanager`, `emulator` or `d8`, and no `ANDROID_*` environment variable. Untouched by this row, therefore unproven:

1. Gradle sync of `android/` and any `assembleDebug` — no APK was produced here, so `android/` compiles is **not** claimed.
2. The **merged** manifest. `tools:node="remove"` is the standard merger instruction and the app manifest is asserted as text, but the final permission set is only visible to a build.
3. `POST_NOTIFICATIONS` as a runtime grant on API 33+, and what the plugin returns without it.
4. Channel `tempinum-alerts` being created **before** the first schedule — the constant exists, the creation call is T013's.
5. Any alert actually ringing, and `allowWhileIdle` surviving Doze.
6. `50 rows × 2 bells × 7 days = 700` pending alarms against Android's per-app concurrent ceiling (commonly put near 500).

## Owed to T012 / T013

- Arm through `notificationId` (start bell) and `remindNotificationId` (remind bell), and pass `ALERT_CHANNEL_ID`. No id or channel literal at a call site; `MAX_ALARMS_PER_DAY = 100`, `MAX_ITEMS = 50` and `MAX_SLOT_NUMBER = 49` stay single-owned in `src/store.ts`.
- Reconcile the 700 pending-alarm figure above before claiming a full schedule rings; if the ceiling changes it is one constant in `src/store.ts`, not a second number in the arming code.
- If a device on Android 12/12L (API 31–32) enters the test: replace the remove marker with `SCHEDULE_EXACT_ALARM` carrying `android:maxSdkVersion="32"` and `tools:node="replace"` — the pairing, not a deletion.
- Publishing on Google Play later flips the exact-alarm choice to `SCHEDULE_EXACT_ALARM` (`SPEC` §9).

## Owed to the owner

- `.github/workflows/build-apk.yml`: pin JDK **21** + Android SDK, read `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Nothing builds an APK until it exists.
- Hand test from PR #12: close and reopen the item sheet, confirm each cleared error line stays cleared.
- If the add-row path in `App.tsx` or `src/store.ts` is touched again, re-check `roomForItem(count)` immediately before the append (two tabs open, or a caller that commits directly).

## Rollback

Remove the files this row created — `android/` (all 53 tracked entries), `capacitor.config.ts`, `src/notifications.ts`, `src/notifications.test.ts`, `docs/tasks/T011-android-shell.md` — and revert `tsconfig.json`'s `include` entry, the `docs/SPEC.md` §3/§6/§9 sentences, and the `README.md` status line to their state at `879d537`. The `docs/TASKS.md` row is untouched by this branch (T011 flips `DONE` on the T012 branch, per the registry law), so no registry edit needs rolling back.
