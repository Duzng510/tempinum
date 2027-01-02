# T006 — `src/store.ts`: schema, keys, export format

Registry row: `T006 | src/store.ts — schema, keys, export format`.
Acceptance (SPEC §7): the three limits declared once, and *corrupt is not empty* — keep the archive,
do not delete.

Three files, 556 lines, none of them imported by the running app yet: `src/store.ts` (261),
`src/store.test.ts` (258), `src/testLocalStorage.ts` (37). T010 is the row that connects the spine to
the screens; here the module and its proof stand on their own.

## What the module owns

| Export | Contract line it enforces |
| --- | --- |
| `KEYS` | the five `localStorage` keys; `legacyItems` is read only to migrate, never written |
| `LIMITS` | title 120, note 500, group 24 — the only place these three numbers exist |
| `itemsCorruptKey` / `notesCorruptKey` | `…:corrupt:<ts>` archive names |
| `validateItem` | an `Item` row, eleven fields, nothing else survives |
| `readItems` / `writeItems` | `empty` \| `ok` \| `corrupt`, with the archive key on the corrupt path |
| `migrateV1Items` | v1 → v2: fill `colorId` 0 and `group ""`, keep `slotNumber` |
| `seedIfFresh` | seed only when neither items key has ever existed |
| `notificationId` / `RESERVED_NOTIFICATION_IDS` | `1000 + slotNumber * 10 + weekday`; 999 and 950 |
| `buildExport` / `parseImport` | `version: 4` file, and everything a read of one may answer |

## Decisions

**The corrupt path never writes back.** Bytes that will not parse, a value that is not an array, and an
array holding one bad row all read `corrupt`: the original key keeps its exact bytes, a copy lands in
`tempinum:v2:items:corrupt:<ts>`, and the rows that did parse are still shown. Repairing unreadable
data by deleting it is the failure mode this acceptance clause names, so the module has no code path
that removes a key it could not read.

**Never written is not corrupt.** A missing key is a valid empty schedule (`status: "empty"`), and
reading it creates no keys at all.

**Migration is a copy, not a move.** `tempinum:v1:items` is never touched, so the slots its armed
alerts are named after stay intact and the whole step is re-runnable. It is a no-op when v1 is absent
or when v2 already holds bytes, and a v1 row that no longer passes the v2 schema is dropped with the
source archived rather than written into the new key half-repaired.

**Seeding answers "has this device ever held items", not "is the list empty".** A schedule the owner
cleared on purpose must not come back with sample rows, so the check is the presence of either items
key. The seed content itself is an argument, not a constant here — see the open call below.

**The slot repair runs before the row is judged.** The first draft validated each import row and
repaired slots afterwards, which is the wrong order: a row whose `slotNumber` is absent is dropped by
`validateItem` and never reaches the repair that exists for it. JSON has no way to carry `undefined`,
so the missing field arrives as *no key at all*. An absent slot now travels as a sentinel
(`Number.MAX_SAFE_INTEGER`) that real data cannot hold, because `validateItem` only accepts
`0 … MAX_SAFE_INTEGER - 1`. This was found by a test that failed, not by reading the code.

**Note field rules are not here.** `parseImport` distinguishes an absent `notes` key (device notes stay
untouched) from `"notes": []` (a deliberate delete) and refuses a non-array, but the shape of a note
belongs to `src/notes.ts` at T007. The file format is the store's fact; the note schema is notes'.

**`pomodoro` is read, not applied.** The export writes it absent rather than `null`, and `{days: {}}`
stays a genuinely empty history. That the device keeps its own statistics after an import is T010's
call to honour, and the contract already states it.

**The reserved ids are kept out by the input guard, not by patching the arithmetic.**
`1000 + slotNumber * 10 + weekday` is fixed; `validateItem` is what refuses a negative or fractional
slot and a weekday outside 0–6. The test sweeps slots 0–500 against all seven weekdays and asserts
neither 999 nor 950 ever appears.

`newId` uses `crypto.randomUUID` with a generated fallback because an Android WebView old enough to
lack it is a real device state, not a hypothetical.

## Failing-first evidence (L04)

`src/store.test.ts` has 24 tests. Each was written against a defect, then the defect was seeded into
`src/store.ts` and the suite re-run; the table records the seeded change and what reddened.

| Seeded defect | Red tests |
| --- | --- |
| archive copy removed | 3 |
| corrupt reported as `empty` | 2 |
| unreadable key deleted after archiving | 2 |
| non-array value deleted from the live key | 1 — and this one exposed a gap |
| weekday dropped from the id formula | 1 |
| migration resets `slotNumber` to 0 | 1 |
| a missing `notes` key read as `[]` | 1 |
| group cap widened to 25 | 2 |
| seeding ignores the "ever existed" check | 1 |
| `pomodoro` written as `null` | 2 |

The fourth row is the one worth keeping: `archives a value that is not an array` asserted the archive
existed but never asserted the live key survived, so a mutation that deleted it stayed green. The test
now asserts both. A passing check is only evidence after something has made it fail.

**The gate path measures too.** On the pushed branch the step prints `SKIP unit tests (T006 not DONE)`
and the whole run ends `GATE: PASS (9 pass, 1 skip)`, because the row flip rides the next branch by
this repo's convention. To prove the step is not inert, `docs/TASKS.md` was flipped to `DONE` in the
work tree only, never committed: `unit tests` went `PASS`, and with a seeded formula defect it went
`FAIL  unit tests — exit 1` with the run at `GATE: FAIL (2 check(s) failed…)`. The same run also
printed `FAIL  registry shape — row T006 is DONE without a PR #N (or @ sha) proof`, so the law itself
rejects a premature flip and the probe could not have been committed by accident. The row was restored
from a copy and `diff` confirmed both files byte-identical to their committed state.

## Measured (2027-01-02, this branch)

`npm run typecheck` clean · `npm run test` 24 passed · `bash tools/verify.sh` →
`GATE: PASS (9 pass, 1 skip)` · bundle
`fonts 101528/110000 · css 34626/35000 · js 273385/305000 · total 414348/450000 raw B`.

Nothing moved: css stayed 34,626 B and js stayed 273,385 B, so the 374 B of css headroom is intact and
`tools/bundle-budget.json` was not touched. `js` cannot change while no screen imports the module.
The css number needed defending, though — the first build came out at 34,644 B, and the whole
difference was `.grow{flex-grow:1}`: Tailwind v4 reads `src/**/*.ts` as class input, and the bare word
`grow` in one of my doc comments was enough. Rewording that comment returned the build to 34,626 B,
which is why a comment in `src/` is styled text and not only prose. (`.filter` does not leak this way:
`.filter(` in code is not a candidate, and the built css carries no `--tw-blur`.)

## Not measured

- `localStorage` quota failures and the real write-rejection behaviour of a device: the suite runs in
  the node environment against a fake, by design. T010 and T016 own the device view.
- Whether an import of a v1/v2/v3 file with a real shape exists anywhere: the parser accepts versions
  1–4 and there is no captured legacy file in the repo to test against.
- The screens still read `src/mock.ts`; nothing in the app path uses `store.ts` yet, so no browser
  observation of these rules exists. That is T010's job, not a claim made here.

## Open calls for the owner

1. **How many sample items?** SPEC §6 and README both say *three*, and `docs/ui/prototype.html` —
   pinned, so it will not be edited — declares eight `SAMPLE_ITEMS`. The row rule (`seedIfFresh`) is
   implemented and takes its content as an argument; the list itself is the owner's call and
   nothing supplies it until T010.
2. **Max slot count and alerts per day** stay undecided in SPEC §6. The id formula was tested up to 500
   slots, which is a sweep, not a limit the repo asserts.
3. README still opens with `**Status:** skeleton (T001)`; T003 set the language rule, not that line. It
   is now three rows stale and should be corrected on a row that touches README.

## Rollback (L19)

`git rm src/store.ts src/store.test.ts src/testLocalStorage.ts` — those three files are the whole
change, nothing else imports them, and the registry row returns to `TODO |` with an empty Notes cell.
