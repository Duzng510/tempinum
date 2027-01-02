# T007 — `src/notes.ts`, `src/pomodoro.ts`, `src/syncGuard.ts`

Registry row: `T007 | src/notes.ts + src/pomodoro.ts + src/syncGuard.ts | DOING | PR #7`.
Acceptance (SPEC §7): `npm run test` green, and a sync overtaken while waiting **must not be written**.

## What landed

| File | Size | Role |
| --- | --- | --- |
| `src/syncGuard.ts` | 29 lines | the latest-wins token a notification sync carries |
| `src/notes.ts` | 99 lines | note shape, stamps, order, storage, corrupt law for `tempinum:v1:notes` |
| `src/pomodoro.ts` | 151 lines | wall-clock sessions, break cycle, day statistics, the 60-day window |
| three `src/*.test.ts` suites | 49 tests | the three modules scored in the node environment |

Two committed files were touched to make that possible. `src/types.ts` gains `PomodoroPhase`,
`RunningSession` and `StoredPomodoro` (`src/usePomodoro.ts` aside, §3 lists it but no row owns it —
see the open calls); T005 set the precedent by adding `TemplateBloc` from a UI row. `src/store.ts`
exports `isRecord` and `newId` instead of keeping them private, and the fallback id prefix moved from
`it-` to `id-` because notes use it too. Four lines, no behaviour change: the T006 suite still passes
against it untouched.

## Decisions

**A sync loses the right to write the moment a newer one begins.** `begin()` hands out a token, and
`commit(token, write, value)` runs the write only while that token is still the newest. Two design
points are worth stating because they are the ones a caller can get wrong. A write that landed *before*
the next sync began is not rolled back — it was true at the moment it was made. And a token this guard
never issued cannot win: `newest` starts at 0, so 0 is "no attempt", and an id from a second guard
instance is meaningless in the first. The token, not a promise, is the arbitration — T012 and T013 call
`begin()` before they touch the plugin and `commit()` when the plugin answers.

**Note text is capped by the number the store declares.** `notes.ts` imports `LIMITS.note`; it does not
carry a second 500. The probe that proves it (widening `LIMITS.note` in `store.ts` reddens the note
suite) is recorded below, because a shared constant nobody breaks is a shared constant by accident.

**A note with only whitespace is not stored.** The contract says an empty note is never stored; a row
of three spaces renders identically to nothing in the panel, so `text.trim() === ""` is treated as
empty. This is a tightening, not an allowance, and the edit sheet already refuses an empty draft.

**Stamps are clamped, then ordered.** `updatedAt` may never sit before `createdAt`, so a read clamps
both into the range a `Date` can hold (±8.64e15 ms) and raises the edit stamp to the creation stamp if
a clock moved backwards. Both repairs happen in `validateNote`, so the invariant holds for rows already
in the key — an old note saved by an earlier build cannot resurrect a nonsense timestamp.

**One sort, three places.** `sortNotes` (pinned first, then most recently edited) is the only
implementation, and `writeNotes` stores the key already in that order. That makes the panel, the
key and the export file agree without any of them re-deciding. `sortNotes` copies its input: the panel
must not reorder a React state array in place.

**A pomodoro break is armed at the moment the app comes back, not at the moment the focus ended.** If
the phone sat in a pocket from 17:30 to 18:10 through a 25-minute focus, the break starts at 18:10 and
runs its full five minutes. Arming it at 17:55 would put `endsAt` in the past, and T013 would either
fire a notification the instant it was scheduled or silently drop it — the contract's "a break that
starts while the app is off never alerts on its own" is a consequence of this choice, not a separate
rule.

**Focus minutes only, on the day the session ended.** Breaks credit nothing. A session that crossed
midnight lands on the day its `endsAt` falls in, not the day the app noticed — 23:55 stays on the 26th
even if the phone wakes on the 27th. The window keeps sixty local days counting today, so the 59th day
back survives and the 60th is dropped.

**No archive key for pomodoro.** §6 names `…:corrupt:<ts>` for the schedule and for notes only, so
`readStats` reports `corrupt`, leaves the bytes exactly where they are and writes no new key. The next
deliberate save repairs it, which is the same reconnect-on-action model as items. This boundary was
found by a probe, not by design: see the evidence section.

## Failing-first evidence (L04)

The three suites were written before the modules existed, and the red state was measured, not assumed:
with the three implementation files moved aside, `npx vitest run` on the three suites exits 1 with
`Test Files 3 failed (3)`, `Tests no tests` and one `Cannot find module './notes.ts'` style error per
suite. Green came after, and then every claim was broken on purpose, one mutation at a time. The `red`
column is the failing-test count printed by that run.

| Seeded defect | red |
| --- | --- |
| baseline, nothing seeded | 0 |
| staleness check removed from `commit` | 1 |
| whitespace-only note accepted | 2 |
| pinned notes sorted last | 2 |
| stats day taken from the wake-up moment | 1 |
| long-break cycle off by one | 4 |
| break minutes counted as focus | 1 |
| 60-day window widened by one day | 1 |
| break armed at the old `endsAt` | 1 |
| running session leaks into the export | 2 |
| countdown allowed to go negative | 1 |
| session dropped from the stored key | 1 |
| preset guard removed | 2 |
| archive key invented for the pomodoro value | 0 the first time, then 1 |

The last row is the finding. The mutation patched the branch that rejects *well-formed JSON of the
wrong shape*, while the only corrupt test I had written seeded *unparseable bytes* which returns
before the branch. Green here did not mean the rule was safe, it meant the test never reached it. The
suite now has `reports well-formed bytes of the wrong shape the same way`, and re-running the same
mutation reddens exactly that test. The two earlier counts of 0 in this session were also the mutation
not landing, verified by grepping the file afterwards rather than trusting the pattern.

**The gate scored the suite for real on this branch.** T006's row flipped to `DONE` in the first commit
here, so `unit tests` measured instead of skipping, and the run ended `GATE: PASS (10 pass, 0 skip)`.
Seeding the staleness check away printed `FAIL  unit tests — exit 1` inside
`GATE: FAIL (2 check(s) failed, 8 pass, 0 skip)`. The second failure was `typecheck — exit 2`, which is
not a mystery: deleting that line left `token` unreferenced and `noUnusedParameters` caught it. Both
files were restored from copies and `diff` plus `git status` confirmed the staged tree matched.

## Measured (2027-01-02, this branch)

`npm run typecheck` clean · `npm run test` 73 passed in 4 files (24 from T006, 49 new — one more than
the 48 first run, the test the probe added) · `bash tools/verify.sh` → `GATE: PASS (10 pass, 0 skip)` ·
bundle `fonts 101528/110000 · css 34626/35000 · js 273385/305000 · total 414348/450000 raw B`.

Both the css and the js artifacts came out **byte-identical to T006**: css hash `index-0z5Y-AgM` and js
hash `index-C2S4_EBq` are the same names the pre-T006 build had, and the sizes match to the byte. The
three modules and three suites add nothing to the shipped bundle — nothing in the app graph imports
them yet — and after T006's `.grow` lesson I checked rather than assumed: the first build sat at
34,626 B, so no new prose utility leaked out of these files. The css headroom stays 374 B and
`tools/bundle-budget.json` was not read from this branch, let alone edited.

## Not measured

- No screen reads these modules yet. `NotesPanel` and `PomodoroPanel` still take `src/mock.ts`, which
  T010 deletes, so everything above is a node-environment proof and not a browser observation.
- `localStorage` quota exhaustion on a device: the fake never refuses a write.
- Whether a real legacy v1 notes payload exists in the wild: `validateNote` repairs old rows into the
  invariant, and there is no captured legacy key to run against.
- The pomodoro alert on id 950 and `allowWhileIdle` past Doze: T013, and device-only by nature (§9).

## Open calls for the owner

1. **`src/usePomodoro.ts` has no owning row.** §3 lists it among `src/` files; the owner list in the
   same section and all seventeen rows never name it. Under §5 an unowned deliverable goes to the owner
   before code, so the hook was not written here. Its row is T010 or T014 — the owner decides,
   and an agent will not renumber the registry to fix it.
2. **Cycle carry-over is the caller's.** `startFocus(minutes, now, completedFocus)` takes the count the
   previous break carried; nothing persists a cycle counter outside the session, because the contract
   does not describe one. T010 decides what happens to a cycle that is interrupted by an app kill.
3. **`NotesPanel` sorts inline** (`src/components/NotesPanel.tsx:23-25`) with the same comparator
   `sortNotes` now owns — the duplicate the "one fact, one home" law is about. It was left alone here
   because the row is three `src/*.ts` files and any component edit pulls the baselines back in;
   it belongs to T010, which already rewrites those screens.
4. Carried over from T006, unanswered: sample seed count (three in SPEC §6 and README, eight in
   the pinned prototype), the slot ceiling, and README's stale `**Status:** skeleton (T001)` line.

## Rollback (L19)

```sh
git rm src/notes.ts src/notes.test.ts src/pomodoro.ts src/pomodoro.test.ts \
  src/syncGuard.ts src/syncGuard.test.ts
git checkout main -- src/store.ts src/types.ts docs/TASKS.md
```

The first removes everything this row added; nothing else references those six files. The second
undoes the four-line `src/store.ts` surface change (the two `export` keywords and the `it-` id prefix)
and the three pomodoro types in `src/types.ts`, and puts both registry rows back to `TODO |` with an
empty Notes cell, which is what `main` holds today.
