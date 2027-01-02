# T008 — `src/time.ts`, `src/templates.ts`, `src/templateBuckets.ts`

Registry row: `T008 | src/time.ts -> templates.ts -> templateBuckets.ts | DOING | PR #8`.
Acceptance (SPEC §7): `dayRangeLabel` + the `[start, end)` bucket correct; apply **appends**.

## What landed

| File | Size | Role |
| --- | --- | --- |
| `src/time.ts` | 49 lines | the clock reader, the Sunday-first day labels, `dayRangeLabel`, `remindText` |
| `src/templates.ts` | 73 lines | the two 12-bloc timetables and `applyTemplate` |
| `src/templateBuckets.ts` | 37 lines | the four day parts and the `[start, end)` placement |
| three `src/*.test.ts` suites | 32 tests | the three modules scored in the node environment |
| `src/store.test.ts` | +2 tests | the slot ceiling the owner set on 2027-01-02 |

Two merged files changed. `src/store.ts` exports `lowestFree` and `MAX_SLOT_NUMBER = 50`, and a slot
number above the ceiling now travels through the same reissue path as a missing one. `src/mock.ts` lost
the six definitions it was holding on loan (`DAY_LABELS`, `toMin`, `dayRangeLabel`, `remindText`,
`MOCK_TEMPLATES`, `MOCK_BUCKET_LABELS`) and re-exports their new homes instead. No component was edited,
so `docs/ui/baseline/` is still the truth for what the screens look like.

## Decisions

**Apply is an append, and the old rows are frozen.** `applyTemplate(existing, key)` returns
`[...existing, ...appended]` and never renumbers a row it was given. A stored row's `slotNumber` is the
name its armed alert was scheduled under, so renumbering an existing row on apply would leave yesterday's
bell pointing at a different item — or at none. Only the incoming rows look for a number, and they take
the lowest free one, zero included: a schedule using slots 1 and 2 gets 0, 3, 4 … rather than 9, 10, 11.

**The ceiling is enforced where numbers are handed out, not where rows are read.** `slotOf` in
`src/store.ts` accepts 0…50 now, so an imported row at slot 61 is reissued like a row with no slot at
all. It is deliberately **not** a `validateItem` rejection: rejecting there would *drop the row*, which is
the one thing the corrupt law (SPEC §6) forbids — a row the owner can still see never disappears because
of a number. Applying both timetables to a full 50-row schedule is therefore the caller's problem to
display, and it is written as an open call below rather than answered with an invented refusal.

**One free-number rule for both paths.** `lowestFree` was private to the import repair. Templates needed
the identical rule, so it is exported rather than rewritten: two allocators that disagree hand out the
same slot twice, and a duplicate `slotNumber` is two items sharing one alert ID.

**The timetable data is the pinned reference's, byte for byte.** The 24 blocs were transcribed from
`docs/ui/prototype.html:923-949` and verified with a normalized diff against that file (24 lines, no
difference), because "copied from the prototype" is a claim that rots the moment one title is retyped.
SPEC §6 had called the times "awaiting owner"; the reference already carries them, together with the
5 + 4 bell flags its own tab labels print. `src/templates.ts` ships those numbers and the confirmation
call stays open below — the prototype's own sample note (`prototype.html:918`) is the thing asking for it.

**A bloc owns the part it starts in, and says so twice when it runs over.** `placeBlocs` keeps §6's
`[start, end)` rule: starting at 11:00 is Trưa, ending at 11:00 is still Sáng, and one that crosses a
boundary repeats below the later part as a `kéo dài đến` line while its own row stays where it began.
The repeat is preview only — the function returns the same bloc objects it was handed and invents none,
which is why the suites assert the row count, not just the labels.

**`dayRangeLabel` now reads a Saturday-Sunday pair as one span.** The loan version in `src/mock.ts`
printed `[6, 0]` as "CN, T7" while it printed `[5, 6, 0]` as "T6–CN". Joining is limited to a set that
splits into exactly two runs meeting across the end of the week, so a wrapped span can never be printed
out of order; four scattered days still read "CN, T3, T5, T7". No mock row hits `[6, 0]`, which is why
the baselines do not move.

**A template row starts with no reminder lead.** `remindBeforeMinutes: 0` is the same opening value
`src/components/ItemSheet.tsx:27` uses, and a timetable cannot know how early its owner wants to be
told. `note` stays empty and all seven days are set, because "repeating identically all 7 days" is the
contract's sentence for what a template bloc is.

## Failing-first evidence (L04)

The three suites were written before the modules existed and the red was measured: with nothing to
import, `npx vitest run` on the four files exited 1 with `Test Files 4 failed (4)`,
`Tests 2 failed | 24 passed (26)` and one `Cannot find module './time.ts'` / `'./templates.ts'` /
`'./templateBuckets.ts'` per suite. The two failures inside `src/store.test.ts` were exactly the two
ceiling tests added for this row, so the other 24 store tests were proven untouched by the change.
Then every rule was broken on purpose, one at a time; each mutation was asserted to have landed by the
script that applied it (`landed:` plus a one-occurrence check) before the run was read. `red` is the
failing-test count printed by that run.

| Seeded defect | red |
| --- | --- |
| baseline, nothing seeded | 0 |
| half-open start test flipped to `>` (Sáng swallows 11:00) | 2 |
| crossing test `end >= startMin` (a bloc ending on a boundary repeats) | 1 |
| continuation branch deleted | 3 |
| apply overwrites the schedule instead of appending | 3 |
| allocator ignores the slots already taken | 2 |
| seven-day case removed from `dayRangeLabel` | 1 |
| weekend join removed | 2 |
| zero-minute reminder stops reading "Đúng giờ" | 1 |
| clock junk returns `NaN` instead of the start of the day | 1 |
| `MAX_SLOT_NUMBER` pinned to 500 instead of 50 | 1 |
| ceiling not applied where slots are reassigned | 1 |
| one student bloc deleted | 6 |
| a bell flag inverted (5 becomes 6) | 1 |
| template rows stop repeating on all seven days | 1 |
| template reminder default drifts to 10 | 1 |

**The gate scored this suite through the real path.** With `dayRangeLabel`'s weekend join replaced by
`if (false)` on the *staged* tree, `bash tools/verify.sh` printed `FAIL  unit tests — exit 1` inside
`GATE: FAIL (1 check(s) failed, 9 pass, 0 skip)` and exited 1; the same tree restored printed
`GATE: PASS (10 pass, 0 skip)` with exit 0. The registry shape step kept PASSing (17 rows, 4 columns)
after row T010's Task cell was widened to name its debts, so the debt text did not mint or split a row.

One accident is on record here rather than hidden: the command meant to undo that staged mutation was
`git restore --source=HEAD --staged --worktree src/time.ts`, and `HEAD` has no such file, so it deleted
it. The file was rewritten from this session's own content and proven faithful by measurement — the
following build produced the same artifact names and byte counts as the build before the accident
(`index-0z5Y-AgM.css` 34,626 B, `index-DWZBe31p.js` 273,529 B) and the suite re-ran 107/107 green.
For a file that is not in `HEAD` yet, undo means `git checkout -- <file>` from the index, not
`--source=HEAD`.

## Measured (2027-01-02, this branch)

`npm run typecheck` clean · `npm run test` **107 passed in 7 files** (73 from T007, 34 new: 11 time,
11 templates, 10 buckets, 2 ceiling) · `bash tools/verify.sh` → `GATE: PASS (10 pass, 0 skip)`, exit 0,
`secret scan (88 tracked files…)` · bundle
`fonts 101528/110000 · css 34626/35000 · js 273529/305000 · total 414492/450000 raw B`.

**css is byte-identical to T006 and T007** (`index-0z5Y-AgM.css`, 34,626 B) — the three modules put prose
into `src/**`, which Tailwind v4 does scan, and nothing leaked; the headroom stays 374 B and
`tools/bundle-budget.json` was not read from this branch, let alone edited. **js grew by 144 B** because
the re-exports pulled the three modules into the app graph through `src/mock.ts`. The bloc data itself
was already shipping inside `src/mock.ts` since T005, so the growth is the moved code, not the data.

## Not measured

- No screen imports these modules yet. `TemplateSheet` still reads `src/mock.ts` and computes the day
  parts inline, so everything above is a node-environment proof and not a browser observation.
- The re-export wiring in `src/mock.ts` cannot be scored in node at all: that file reads
  `window.location.search` at module scope, and jsdom is rejected by design (SPEC §2). It is proven by
  `npm run typecheck` plus `npm run build` — the app still compiles and builds — not by a test.
- Whether the 24 bloc times are the times the owner wants: they are the reference's, verified as such.
- What applying a timetable to a schedule already at 50 rows should say to the user. Not coded, not
  invented.
- Alert arming for 12 appended rows at once, and whether 24 more entries fit the device's pending
  notification budget: T012/T013, device-only by nature (SPEC §9).

## Open calls for the owner

1. **Confirm the 24 bloc times.** `src/templates.ts` ships the reference's values; SPEC §6 and §9 still
   mark them awaiting the owner. A change is a data edit in one file.
2. **Applying a timetable when the schedule is at the ceiling** is unhandled on purpose. It needs 50
   rows already present. The row that owns the sheet is T010.
3. **The alerts-per-day ceiling is still unset** (SPEC §9), so `9–11 alarms/day` for a full week remains
   "unknown whether it fits", not "fits".
4. Handed to T010 and written into its registry cell so they cannot drift: `src/usePomodoro.ts` (its
   owner row is now named in SPEC §3), the local sort at `src/components/NotesPanel.tsx:23-25` that
   duplicates `sortNotes`, and `MOCK_LIMITS` in `src/mock.ts` which duplicates `LIMITS` in
   `src/store.ts` — the third one found while wiring this row and left alone for the same reason as the
   other two: it is a component-adjacent edit and T010 rewrites those screens.

## Rollback (L19)

```sh
git rm src/time.ts src/time.test.ts src/templates.ts src/templates.test.ts \
  src/templateBuckets.ts src/templateBuckets.test.ts
git checkout main -- src/store.ts src/store.test.ts src/mock.ts docs/TASKS.md docs/SPEC.md README.md
```

The first removes everything this row added; nothing else references those six files. The second undoes
the three merged-file edits — `MAX_SLOT_NUMBER` and the exported `lowestFree` and the ceiling bound in
`slotOf`, the two ceiling tests, and `src/mock.ts`'s six re-exports going back to their own copies — and
puts the registry, SPEC and README back to the state `main` holds, which is `T008 | TODO |` with the
owner's verdicts already recorded there by commit `7746ad3`.
