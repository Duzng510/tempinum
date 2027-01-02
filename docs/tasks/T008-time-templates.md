# T008 — `src/time.ts`, `src/templates.ts`, `src/templateBuckets.ts`

Registry row: `T008 | src/time.ts -> templates.ts -> templateBuckets.ts | DONE | PR #8`.
**Landing (measured 2027-01-02):** the owner squash-merged PR #8 into `main` as `36de2e7`; `main` was
fetched before this line was written, and the merge SHA lives here rather than in the registry cell
because the gate pins that cell to `^PR #[0-9]+$` (`tools/verify.sh`, the `registry shape` step) —
`PR #8 @ 36de2e7` would turn the check red.
Acceptance (SPEC §7): `dayRangeLabel` + the `[start, end)` bucket correct; apply **appends**.

## What landed

| File | Size | Role |
| --- | --- | --- |
| `src/time.ts` | 49 lines | the clock reader, the Sunday-first day labels, `dayRangeLabel`, `remindText` |
| `src/templates.ts` | 73 lines | the two 12-bloc timetables and `applyTemplate` |
| `src/templateBuckets.ts` | 37 lines | the four day parts and the `[start, end)` placement |
| three `src/*.test.ts` suites | 32 tests | the three modules scored in the node environment |
| `src/store.test.ts` | +3 tests | the row ceiling the owner set on 2027-01-02, its index range, the alarms-per-day ceiling |

Two merged files changed. `src/store.ts` exports `lowestFree`, `MAX_ITEMS = 50`, `MAX_SLOT_NUMBER =
MAX_ITEMS - 1` and `MAX_ALARMS_PER_DAY = MAX_ITEMS * 2`, and a slot number outside `0..49` now travels
through the same reissue path as a missing one. `src/mock.ts` lost
the six definitions it was holding on loan (`DAY_LABELS`, `toMin`, `dayRangeLabel`, `remindText`,
`MOCK_TEMPLATES`, `MOCK_BUCKET_LABELS`) and re-exports their new homes instead. No component was edited,
so `docs/ui/baseline/` is still the truth for what the screens look like.

## Decisions

**Apply is an append, and the old rows are frozen.** `applyTemplate(existing, key)` returns
`[...existing, ...appended]` and never renumbers a row it was given. A stored row's `slotNumber` is the
name its armed alert was scheduled under, so renumbering an existing row on apply would leave yesterday's
bell pointing at a different item — or at none. Only the incoming rows look for a number, and they take
the lowest free one, zero included: a schedule using slots 1 and 2 gets 0, 3, 4 … rather than 9, 10, 11.

**The ceiling counts rows; the index range is one shorter.** The owner's number is *50 items a schedule
may hold*, and because `slotNumber` starts at 0 the highest number that exists is **49** — 50 places, not
51. `src/store.ts` therefore declares `MAX_ITEMS = 50` and derives `MAX_SLOT_NUMBER = MAX_ITEMS - 1`, so
the count and the range cannot drift apart and nobody downstream has to remember which one a comparison
means. `slotOf` accepts `0..49`, so an imported row at slot 50 or 61 is reissued like a row with no slot
at all. It is deliberately **not** a `validateItem` rejection: rejecting there would *drop the row*, which is
the one thing the corrupt law (SPEC §6) forbids — a row the owner can still see never disappears because
of a number. The first cut of this row wrote the bound as `0..50`; SPEC §6/§9 and the README field table
carried the same `0-50`, and all four are corrected here.

**One alarm budget, one constant.** The owner settled 100 alarms/day on 2027-01-02 — the row ceiling
doubled, one row counting as its start bell plus its remind-before bell — written as
`MAX_ALARMS_PER_DAY = MAX_ITEMS * 2` in `src/store.ts` so re-tuning it against a real device is one line
(SPEC §6, §9). Nothing consumes it yet: arming is T013, which inherits the number rather than picking one.

**One free-number rule for both paths.** `lowestFree` was private to the import repair. Templates needed
the identical rule, so it is exported rather than rewritten: two allocators that disagree hand out the
same slot twice, and a duplicate `slotNumber` is two items sharing one alert ID.

**The timetable data is the pinned reference's, byte for byte.** The 24 blocs were transcribed from
`docs/ui/prototype.html:923-949` and verified with a normalized diff against that file (24 lines, no
difference), because "copied from the prototype" is a claim that rots the moment one title is retyped.
SPEC §6 had called the times "awaiting owner"; the reference already carries them, together with the
5 + 4 bell flags its own tab labels print. `src/templates.ts` ships those numbers and the confirmation
call stays open below — the prototype's own sample note (`prototype.html:918`) is the thing asking for it.

**A full schedule refuses the whole group, never half of it.** The owner answered the open call on 2027-01-02:
applying a 12-bloc timetable when fewer than 12 places are left is blocked **all-or-nothing** and the sheet
names the free places in Vietnamese — *"Chỉ còn 8/50 chỗ trống, không đủ áp mẫu 12 mục"*. `applyTemplate`
is left as a pure append here; the guard is the caller's, and T010 owns the caller. **One sub-case is still
the owner's:** whether the same timetable pressed twice appends a second copy or is blocked. SPEC §6/§9
record both halves, and the 24 bloc lines themselves were printed for the owner's eyes in the same round —
**they are not yet confirmed**, so the "awaiting confirmation" flag stays in SPEC until the nod lands.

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
| the ceiling read as an index (`MAX_SLOT_NUMBER = MAX_ITEMS`, i.e. `0..50` = 51 places) | 2 |
| ceiling not applied where slots are reassigned | 1 |
| one student bloc deleted | 6 |
| a bell flag inverted (5 becomes 6) | 1 |
| template rows stop repeating on all seven days | 1 |
| template reminder default drifts to 10 | 1 |

The last row is this round's own proof that the correction is testable rather than cosmetic: `MAX_ITEMS - 1`
swapped for `MAX_ITEMS` on the working tree — through a copy, not `git restore`, since the uncommitted
corrections exist nowhere in git yet — printing `2 failed | 25 passed (27)` from
`npx vitest run src/store.test.ts`: the pin and the boundary, with the other 25 store tests proven
untouched. The file then came back byte-for-byte and the constant reads `MAX_ITEMS - 1` again.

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
`--source=HEAD`. **Standing rule taken from this round: never run `git restore --source=HEAD` on a file
that does not exist in `HEAD`** — it is a deletion wearing an undo's name.

Equal bundle bytes only prove the *compiled* JS matches; they say nothing about a comment or a type
annotation, which the compiler throws away. So `src/time.ts` was re-audited line by line against the
version this row removed from `src/mock.ts` (`git show main:src/mock.ts`): all five definitions are
present with their four comment blocks and every signature — `DAY_LABELS: readonly string[]` by
`as const`, `toMin(hhmm: string): number`, `dayRangeLabel(days: number[]): string`, the private
`labelRun(run: number[]): string`, `remindText(minutes: number | string): string`. Two differences are
deliberate and both are tested: the loan version special-cased only `[5, 6, 0]` and left `[6, 0]` reading
"CN, T7", while the module joins any two runs that meet across the end of the week; and the loan version
read the clock with `h || 0`, which the module states as `Number.isFinite(h) ? h : 0` — the same answer
for every value the contract allows, and the reason `""` and `"báo thức"` land at 0 instead of `NaN`.
`dayRangeLabel` gained the boundary cases the audit asked for: `[5, 6, 0, 1]` → `T6–T2`, unsorted `[0, 6]`
→ `T7–CN`, and a three-run set that meets across the weekend but has a gap in the middle
(`[5, 6, 0, 1, 3]` → `CN–T2, T4, T6–T7`), which proves the join cannot fire on a wrapped pair.

## Measured (2027-01-02, this branch)

`npm run typecheck` clean · `npm run test` **108 passed in 7 files** (73 from T007, 35 new: 11 time,
11 templates, 10 buckets, 3 ceiling) · `bash tools/verify.sh` → `GATE: PASS (10 pass, 0 skip)`, exit 0,
`secret scan (89 tracked files…)` · bundle
`fonts 101528/110000 · css 34626/35000 · js 273529/305000 · total 414492/450000 raw B`.

**css is byte-identical to T006 and T007** (`index-0z5Y-AgM.css`, 34,626 B) — the three modules put prose
into `src/**`, which Tailwind v4 does scan, and nothing leaked; the headroom stays 374 B and
`tools/bundle-budget.json` was not read from this branch, let alone edited. **js grew by 144 B** because
the re-exports pulled the three modules into the app graph through `src/mock.ts`. The bloc data itself
was already shipping inside `src/mock.ts` since T005, so the growth is the moved code, not the data.
**That 144 B is a debt this row hands forward, not a cap problem:** 273,529 of 305,000 leaves 31,471 B of
js headroom, and T010 — which drops the mock re-exports once the screens import `src/time.ts` and
`src/templates.ts` directly, and deletes the day-part computation inlined at
`src/components/TemplateSheet.tsx:57-64` — is the row that claims it back.

## Not measured

- No screen imports these modules yet. `TemplateSheet` still reads `src/mock.ts` and computes the day
  parts inline, so everything above is a node-environment proof and not a browser observation.
- The re-export wiring in `src/mock.ts` cannot be scored in node at all: that file reads
  `window.location.search` at module scope, and jsdom is rejected by design (SPEC §2). It is proven by
  `npm run typecheck` plus `npm run build` — the app still compiles and builds — not by a test.
- Whether the 24 bloc times are the times the owner wants: they are the reference's, verified as such, and
  printed in the owner's review round — the nod has not been given, so SPEC §6/§9 still carry the flag.
- What applying a timetable to a schedule already at the ceiling does. The owner answered the rule on
  2027-01-02 (all-or-nothing, free places named in Vietnamese); **it is prose in SPEC, not code** — the
  guard lands with T010, which owns the sheet, and reproducing 50 rows needs 50 rows.
- That 100 alarms/day is what an Android device actually tolerates: the constant is declared and pinned in
  node, never handed to a notification manager. T012/T013 on a real phone, and the number is expected to
  be re-tuned there rather than argued about here (SPEC §9).
- Alert arming for 12 appended rows at once, and whether 24 more entries fit the device's pending
  notification budget: T012/T013, device-only by nature (SPEC §9).

## Calls closed by the owner at landing (2027-01-02)

| Call | Verdict | Where it is now law |
| --- | --- | --- |
| The 24 bloc times (12 + 12) | **confirmed verbatim** — the owner read all 24 lines before agreeing, so no blind approval | SPEC §6 Templates, §9 |
| Applying a timetable twice | **skip rows identical on `title + startTime + endTime + daysOfWeek`** — neither a second copy nor a hard block of the whole template | SPEC §6 Templates, §9, registry T010 |
| Applying into a full schedule | **all-or-nothing, counted on the new rows only** after that filter; outcome messages in Vietnamese (`Đã thêm X mục, bỏ qua Y mục đã có`; nothing-new says the schedule already holds the sample; no-fit names free places + rows needed) | SPEC §6, §9, registry T010 |
| Alerts per day | **100**, one constant `MAX_ALARMS_PER_DAY = MAX_ITEMS * 2` | `src/store.ts`, SPEC §6/§9, README |
| Exact alarms | **`USE_EXACT_ALARM`**, `SCHEDULE_EXACT_ALARM` only if the app reaches Google Play | SPEC §6 Notifications, §9, registry T011 |
| Keystore | four secret **names** — values and storage path remain the owner's | SPEC §9, registry T016 |

**Reading the id formula against the new ceiling surfaced a real gap, now recorded as law:** the formula
names a *(slot, weekday)* pair, so a row's start bell and its remind-before bell produce the **same** id and
would overwrite one another. `1000 + 49*10 + 6 = 1496` bounds the **start-bell band only**; the remind bell
needs a disjoint band that also stays clear of the reserved `999`/`950` while both bells together respect the
100/day ceiling. No number was invented here — SPEC §6 (both places) and §9 carry the three constraints and
the registry hands the framing to T011 and the implementation to T013.

**Stray-CJK sweep, asked for after a typo in the agent's own report:** the report line *"không触发"* was an
artifact of the chat message, not of the repo. Scanned every tracked file on `main` (89 files) and every
commit message on every ref (48 commits) for Han / Hiragana / Katakana / Hangul / fullwidth codepoints with
a Python range check — **0 hits**; the literal `触发` appears in no tracked file. The earlier `grep -P`
attempt was discarded as evidence: it matched `·` and so could not distinguish CJK from Vietnamese diacritics.

**Still open, and deliberately not answered by the agent:** `src/components/TemplateSheet.tsx:32` still tells
the user the hours are *"Giờ minh hoạ chờ chủ dự án chốt"* — the prototype's own wording
(`prototype.html:767`), now stale because the times are confirmed. Editing it moves a
`docs/ui/baseline/` screenshot, so the row that rewires this sheet (T010) takes the copy change with the
owner's nod rather than silently.

Carried to T010 and written into its registry cell so they cannot drift: `src/usePomodoro.ts` (its owner row
is named in SPEC §3), the local sort at `src/components/NotesPanel.tsx:23-25` that duplicates `sortNotes`,
`MOCK_LIMITS` in `src/mock.ts` duplicating `LIMITS` in `src/store.ts`, the inline day-part code at
`src/components/TemplateSheet.tsx:57-64`, the **144 B of js** this row's re-exports added, and now the
dedupe-plus-all-or-nothing apply rule.

## Rollback (L19)

```sh
git rm src/time.ts src/time.test.ts src/templates.ts src/templates.test.ts \
  src/templateBuckets.ts src/templateBuckets.test.ts
git checkout main -- src/store.ts src/store.test.ts src/mock.ts docs/TASKS.md docs/SPEC.md README.md
```

The first removes everything this row added; nothing else references those six files. The second undoes
the three merged-file edits — `MAX_ITEMS` / `MAX_SLOT_NUMBER` / `MAX_ALARMS_PER_DAY` and the exported
`lowestFree` and the ceiling bound in
`slotOf`, the three ceiling tests, and `src/mock.ts`'s six re-exports going back to their own copies — and
puts the registry, SPEC and README back to the state `main` holds. **Since this row landed as `36de2e7`,
that state is `T008 | DONE | PR #8`, so a rollback of landed work is a forward commit on a new branch that
also flips the row back, never a rewrite of `main`.** Landing is not the end of the file's story either:
the calls above were closed after the merge, and the dedupe rule and the id-band constraint are code at
T010/T011/T013 rather than here.
