# T010 — the screens read the machine, not the mock

Registry row: `T010 | … | DONE | PR #11`. **Landed 2027-01-02 as squash `01bbd6b` on `main`** (merged by the
owner; the `DONE` flip itself rides the follow-up branch `fix/t010.1-patches`, because row N's flip belongs to
row N+1's branch).
Acceptance (SPEC §7): *tests + build green **and** a real look in a browser at 390×844; no screen still runs
on T005 data*. The row text itself names the work: drop the mocks on the schedule and pomodoro screens, own
`src/usePomodoro.ts`, delete the local sort in `NotesPanel`, retire `MOCK_LIMITS` as a duplicate of
`store.LIMITS`, read `placeBlocs` instead of `TemplateSheet`'s inline day parts, reclaim the bytes the mock
re-exports cost, make the template apply dedupe on `title + start + end + days` and count only new rows
against `MAX_ITEMS` all-or-nothing with the owner's Vietnamese outcome messages, and replace the
`TemplateSheet` subtitle that still called the approved hours provisional.

## Owner decisions (2027-01-02, before any code)

| Question | Nod |
| --- | --- |
| Where do the eight seed rows live once `src/mock.ts` is gone? | **`src/templates.ts`** — the file that already owns the two timetables, exported as `SAMPLE_ITEMS`; `App` calls `seedIfFresh(storage, SAMPLE_ITEMS)`. |
| `SLOT_NAMES / slotClass / slotDotClass / groupSlotFor` — SPEC §3 puts the group colour in `src/theme.ts`, but that file is T014's. | **Open `src/theme.ts` at T010.** SPEC §3 now reads `src/theme.ts → T010 + T014`; T014 keeps the token and type-scale re-check and still owns `src/appearance.ts`. |
| What do the baselines show once the screens read a real device? | **Seed 8 rows, leave notes and pomodoro genuinely empty, re-shoot the frames that move.** No `?mock=` state flag survives the row. |
| `TemplateSheet`'s subtitle still says the hours await the owner. | **`Giờ theo mẫu chuẩn · Chỉ nối thêm`** replaces `Giờ minh hoạ chờ chủ dự án chốt · Chỉ nối thêm`. |

## What landed

| File | Change | Role |
| --- | --- | --- |
| `src/mock.ts` | **deleted**, 124 lines | every fact it carried already has a home; the file had no owner left to speak of |
| `src/usePomodoro.ts` | +258 lines (new) | `createPomodoro(storage, clock)` — the one arm a device holds, its beat, and the view the screen prints; plus `usePomodoro` over `useSyncExternalStore` |
| `src/usePomodoro.test.ts` | 13 tests (new) | the state machine against a hand-driven clock: arm, pause, resume, close, credit, reopen |
| `src/theme.ts` | +38 lines (new) | `SLOT_NAMES`, `slotClass`, `slotDotClass`, `groupSlotFor` — the palette the chips and dots read |
| `src/theme.test.ts` | 7 tests (new) | eight slots, the wrap, an index from outside the palette, and the empty group |
| `src/time.ts` | +45 lines | `runningItem`, `minuteOfDay`, and the clock/label stamps the mock used to hand out (`clockStamp`, `headerDateLine`, `fmtStamp`, `MONDAY_FIRST`) |
| `src/time.test.ts` | 11 → 25 tests | +7 `runningItem`, +1 `minuteOfDay`, +6 stamps and day-strip order that moved with the functions |
| `src/templates.ts` | +76 lines | `SAMPLE_ITEMS` (the seed) and `applyTemplate(key)` returning one of three outcomes |
| `src/templates.test.ts` | 20 tests | the seed's own shape, the four-field identity, the day-set comparison, all-or-nothing, the ceiling |
| `src/App.tsx` | rewritten, 257 lines changed | reads `readItems/migrateV1Items/seedIfFresh`, `readNotes`, `usePomodoro`; owns `commitItems`/`commitNotes`; `DEV_INFO` computed once here |
| `src/components/TemplateSheet.tsx` | 72 lines changed | `placeBlocs` for the day parts, the new subtitle, `onApply(key)` |
| `src/components/{ItemSheet,NotesPanel,PomodoroPanel,SettingsPanel,NowCard,ItemRow,DayTabs,GroupChips}.tsx` | repointed | imports off `mock.ts`, `LIMITS`/`FOCUS_PRESETS`/`notificationId`/`sortNotes`/`placeBlocs` as the single owners, `dev` as a prop |
| `src/index.css` | −28 lines | `@source not "./mock.ts"` and the `.mock-flag` rule gone; the two dead utilities named below |

## Decisions

**Nothing is written back after a corrupt read until the user does something.** The law is in `store.ts`
since T006, and the temptation in a screen that now owns real storage is a mount effect that "repairs" the
key. That effect would archive-and-overwrite on the first render of a session the user never chose, which
is the exact thing the archive exists to prevent. So the write is explicit: `commitItems` and `commitNotes`
in `App.tsx` are the only callers of `writeItems`/`writeNotes`, every mutator goes through one of them, and
each clears the banner as it writes. The pomodoro store carries the same rule as a `deliberate` flag on its
own `persist`.

**The apply button hands over a key, not a block list.** `onApply(templateKey)` rather than
`onApply(blocks)`: capacity, dedupe and the all-or-nothing refusal are one decision and they belong next to
the timetables in `templates.ts`, not in a sheet that would have to re-derive them from `items` it does not
hold. The sheet keeps the preview (`placeBlocs`) and nothing else.

**Identity is four fields, and the day list is a set.** `title + startTime + endTime` are compared as
written; `daysOfWeek` is compared as a set, because the edit sheet builds its list Monday-first and a
template row is stored Sunday-first — the same seven days must not look like two plans. Only rows that are
genuinely new count against `MAX_ITEMS`, and a group that does not fit is refused whole, so no partial
schedule can land under a refusal toast.

**The now-card stopped asserting.** `prototype.html:1190` is a picture of a moment, and the port kept its
numbers: the card printed `64%` and `Còn lại khoảng 32 phút` for whatever row it was handed. It is now read
from the clock — `runningItem(items, now)` takes the earliest row whose `[start, end)` contains this minute
and whose weekday list contains today, and the card gets that instant as `nowMin` from the same `Date` the
row was chosen with, so the bar and the sentence cannot disagree. Two consequences the reference does not
have: a row whose alarm is switched off still counts (the card is about the day, not the bell), and the card
disappears when nothing is running — including on every tab but today's, because a row belonging to another
weekday cannot be happening now.

**`DEV_INFO` is computed in `App.tsx` and passed down as a prop.** A module that reads `window` at import
time cannot be pulled into a node test, and `SPEC §2` rejects jsdom. The components take `dev: boolean`; the
only reader of the query string is the composition root, which no test imports.

**Two dead utilities were paying rent in the bundle.** Tailwind v4 reads prose *and* property assignments, so
`PomodoroPanel`'s `PHASE` record key `ring:` emitted a real `.ring{...}` rule (~260 B) for a class nothing
renders — the key is now `arc:`. `.mock-flag` lost its element with the label and its rule went with it
(~370 B). Net css fell for the first time since T005.

## Failing-first ledger

Every new assertion was watched red before the code that satisfies it, and every fix was re-proven by
mutating the landed file. A seed that stayed green is recorded as a finding, not quietly dropped.

| Suite | Red seen | Seed into the landed file | Result |
| --- | --- | --- | --- |
| `templates.test.ts` (seed) | `TypeError: Cannot read properties of undefined (reading 'map')` — `SAMPLE_ITEMS` did not exist yet | — | green after the export |
| `templates.test.ts` (apply) | 11 failed against the pre-dedupe `applyTemplate` | rows byte-identical to the seed | 11 failed |
| `templates.test.ts` (apply, re-proven on the landed file) | — | day set → ordered array compare (`join(",")`) | 1 failed / 19 passed: `expected 12 to be 11` |
| | | `no-room` refusal → half-write the group (`fresh.length = free`) | 2 failed / 18 passed: both `expected 'applied' to be 'no-room'` |
| `usePomodoro.test.ts` | written against a stub, then 3–11 failed per case | no-credit on close | 3 failed |
| | | pause still claims a running arm | 1 failed |
| | | skip from idle books a session | 1 failed |
| | | the beat runs with no listener | 1 failed |
| | | corrupt bytes repaired on read | 1 failed |
| | | a break armed at the old stamp | 1 failed |
| `theme.test.ts` | 1 failed before the module existed | index outside the palette | 1 failed |
| `time.test.ts` (`runningItem`) | fixture bug, see below | start boundary `<=` → `<` | 1 failed |
| | | end boundary `<` → `<=` | 1 failed |
| | | weekday filter removed | 1 failed |
| | | overlap left unsorted | 1 failed |
| | | only rows with the bell on | 1 failed |
| `time.test.ts` (`minuteOfDay`) | `TypeError: minuteOfDay is not a function` | — | green after the export |

**Discarded fixtures and findings, kept because they were real observations.**

- The first `runningItem` overlap case gave row `b` a start of `11:00` and the default end of `10:00`, and
  the suite answered `expected undefined to be 'b'`. The fixture was wrong, not the rule — but it exposed
  that `validateItem` accepts `endTime <= startTime`, so a zero- or negative-span row can be stored. It is
  now a permanent case (`never reads a row that ends before it starts as running`) and an open item below.
- `theme.test.ts` first asserted that a fractional colour index lands on the nearest slot; `groupSlotFor`
  wraps with a modulo, which is the behaviour the reference has. The assertion was rewritten to the wrap,
  not the code bent to it.
- The `headerDateLine` machine-clock case was tightened from `\d` to `\p{L}` after it stayed green against a
  weekday spelled with a digit.

## Browser verification actually performed

`npm run preview` on `localhost:4173`, `#root` pinned to exactly `[0,0,390,844]` (`transform:
translateZ(0)` so the `position: fixed` sheets resolve inside the box), document scroll 0, `?dev=1`. The
preview server is the owner's own process (PID 35229) and was left running; it serves the freshly built
`dist/`. States are reached by clicking the shipped controls; storage is written directly only where the
state *is* storage (empty, corrupt, the 45-row ceiling).

A fresh device — `localStorage.clear()`, reload:

- exactly one key, `tempinum:v2:items`, holding the 8 seed rows; no notes key, no pomodoro key;
- `.mock-flag` count 0 and no `MÔ PHỎNG` string anywhere in the tree;
- day strip `T2 6 · T3 7 · T4 5 · T5 7 · T6 7 · T7 4 · CN 3`, chips `Tất cả · 4 / Sức khỏe · 2 / Học tập · 1 /
  Cá nhân · 1`, Saturday list 4 rows with `T6–CN` on the weekend-spanning run and `Đã tắt` on the disabled one;
- **no now-card at 13:31 on a Saturday** — correct, nothing in the seed is running then.

The now-card read against a frozen clock (`window.Date` patched to 2027-01-02 10:05, then a real tab click to
re-render): headline `ĐANG DIỄN RA · 09:30–11:00 · Học tiếng Anh TOEIC · Học tập`, bar `width: 39%`, sentence
`Còn lại khoảng 55 phút`. Both numbers are what `(605−570)/(660−570)` and `660−605` give; the reference's
`64%` and `32 phút` are gone.

Template apply against real storage, all three outcomes:

| Starting rows | Action | Toast | Rows after |
| --- | --- | --- | --- |
| 8 | apply `Người đi làm` | `Đã thêm 12 mục, bỏ qua 0 mục đã có.` | 20 |
| 20 | apply `Người đi làm` again | `Mẫu lịch này đã có đầy đủ trong lịch, không thêm mục nào.` | 20 |
| 20 | apply `Sinh viên` | `Đã thêm 11 mục, bỏ qua 1 mục đã có.` | 31 |
| 45 (20 real + 25 fillers, 11 template rows still present) | apply `Người đi làm` | `Đã thêm 1 mục, bỏ qua 11 mục đã có.` | 46 |
| 45 fillers, no template row, 5 places free | apply `Người đi làm` | `Chỉ còn 5/50 chỗ trống, không đủ áp mẫu 12 mục.` | 45 — nothing written |

Notes, pomodoro, export, corrupt:

- a note typed into `Ghi chú mới` lands under `tempinum:v1:notes` (the key SPEC §6 names), survives a reload,
  and the panel header reads `1 ghi chú · ghim lên đầu`;
- the pomodoro presets come from `FOCUS_PRESETS` (`15 / 25 / 50`), a start writes
  `{days:{},session:{phase:"focus",minutes:25,...}}`, and after a reload 36 s later the dial read `24:23` —
  wall clock, not a resumed interval;
- `Chuyển pha` flipped to `Nghỉ ngắn 5p · 05:00` and credited `days:{"2027-01-02":{sessions:1,minutes:25}}`,
  which the stats card then printed as `1 phiên / 25 phút`;
- `Xuất JSON` rendered a parseable v4 file: keys `app, version, items, notes, pomodoro`, 45 items, 1 note,
  `pomodoro` carrying `days` only and **no `session`**;
- garbage in `tempinum:v2:items` produced the banner `Dữ liệu lịch có phần bị hỏng` with
  `khoá: tempinum:v2:items:corrupt:1798871817986`, day counts 0, and the archive key still present after a
  deliberate add-row (`Đã thêm mục mới (slot #0).`) which cleared the banner and wrote one real row.

## Baselines re-shot

All 22 frames under `docs/ui/baseline/` are replaced, because the `MÔ PHỎNG` flag sat on every screen and its
removal moved all of them. Nothing was cropped by hand: the harness viewport is 735×901, so `#root` is pinned to
`[0,0,390,844]` by an injected `<style id="cap">` and each shot is cut with
`magick shot.png -crop 390x844+0+0 +repage`. Measured after the fact: 22 files, every one exactly 390×844, 22
distinct md5 sums, and `schedule-light` vs `schedule-dark` differ at 77% of pixels (mean grey 0.946 against
0.192), so the two halves are not the same frame re-labelled.

| Half | Window (device clock) | Frames |
| --- | --- | --- |
| light | 13:45:53 → 13:49:42 | schedule, toast, pomodoro, notes, note-sheet, settings, export-sheet, template-sheet, item-sheet, empty, corrupt |
| dark | 13:50:25 → 13:52:43 | the same eleven |

Each frame is one state of one device: 8 seed rows from `SAMPLE_ITEMS`, notes and pomodoro genuinely absent from
storage, `?dev=1` so the dev-only lines (the alert-id readout, the notification-id formula) appear as they did in
the T009 set. Two consequences of reading a real device rather than a mock are worth naming here:

- **The theme has to be re-picked after every reload.** `themePref` is component state (`src/App.tsx:44`), so the
  dark `empty` and `corrupt` frames each needed `Cài đặt → Tối` clicked again after the reload that set them up;
  the light/dark pairing is only possible because of that, and it is the same fact the Not-measured line records.
- **The corrupt archive key is stamped per capture**, so the two corrupt frames disagree:
  `tempinum:v2:items:corrupt:1798872470571` (light) against `…:1798872751637` (dark). The key is content, not
  layout; a later re-shoot will print a different number.

The status-bar clock is visible in every frame and rolls from 13:45 to 13:52 across the set, so the frames are not
a single frozen instant. Parity against `docs/ui/prototype.html` remains a **Manual AC** (SPEC §7): these PNGs are
the reference a future change is compared to by eye, not a machine-checked diff.

## Bundle, measured

| | T009 (main) | T010 | delta |
| --- | --- | --- | --- |
| fonts | 101,528 | 101,528 | 0 |
| css | 34,757 | **34,211** | −546 |
| js | 275,709 | **281,885** | +6,176 |
| total raw | 416,803 | **422,433** | +5,630 |
| cap | 450,000 | 450,000 | headroom 27,567 |

The css line is the first fall since T005: the mock's re-exports, the `.mock-flag` rule and the accidental
`.ring` rule together cost more than the new component classes. The js rise is the price of the row — a real
store, a real timer and the palette replacing a fixed mock — and it is 23,115 B under its cap. `bash
tools/verify.sh` on this tree: `GATE: PASS (10 pass, 0 skip)`, exit 0, with `typecheck` clean and
`192 tests / 11 files` green.

## Not measured

- **A pixel diff against `docs/ui/prototype.html`.** Manual AC, as every row has called it.
- **Android.** No device, no SDK on this machine; the alarm, the notification id band and Doze stay T011–T013
  claims. Nothing in this row touches `android/`.
- **The `no-room` path with a partially-matching template** — the browser probe reached it only with zero
  matching rows; the mixed case is proven in `templates.test.ts`, not on screen.
- **Theme persistence.** `data-theme` flips correctly on click (measured: `--bg-outer` `#161b24`, body
  `rgb(22,27,36)`), but nothing reads or writes `tempinum:v1:theme` yet and the initial value is `light`, not
  the `auto` SPEC §6 names. That is T014's, and it is why the baselines stay a light/dark pair.

## Open items and the owner's dispositions

Ruled 2027-01-02 at the PR #11 review. Items 1–4 were kept off PR #11 on purpose: that PR had just re-shot all
22 baselines, and a second code change would have forced a second re-shoot. They ship together on
`fix/t010.1-patches`, documented in `docs/tasks/T010-patch-package.md` — the gate pins task docs to
`TNNN-<slug>.md` against a real registry row, and `T010.1` is a patch package, not a row.

1. **`endTime <= startTime` is storable.** `validateItem` accepts it, so a row can occupy no time; the
   now-card and the bar divide by that span. `runningItem` happens to exclude such a row, which is the only
   reason the card cannot show `NaN%`. A validation change is a data-contract change (README §6) and needs a nod.
   → **Ruled: patch before T011.** `validateItem` rejects a row whose end is not strictly after its start and
   `ItemSheet` says `Giờ kết thúc phải sau giờ bắt đầu.` The consequence the owner accepted with it: a shift
   that crosses midnight is no longer one row — it becomes two, with two slots and two bells.
2. **The add-row path has no ceiling guard.** `applyTemplate` refuses when the 50 rows do not fit, but
   `Thêm mới` will happily try to store row 51. The refusal copy is not owned by any row and inventing it
   would be inventing product text.
   → **Ruled: patch before T011, in the same bundle**, because it is what protects the `slotNumber 0..49`
   contract. `roomForItem` now guards the sheet before it opens, with the owner's sentence
   `Đã đạt giới hạn 50/50 mục lịch. Hãy xoá bớt trước khi thêm mới.`
3. **`Nhập JSON` only toasts.** The button reads `Nhập JSON: khôi phục lịch & ghi chú, giữ nguyên thống kê
   Pomodoro trên máy.` and stops; the real file-picker import has no owning row.
   → **Ruled: stop the button pretending.** The toast now states the truth. The real import (schema validation
   plus confirm-before-overwrite) gets **its own registry row after T014** — the owner authorised that row, but
   minting it also moves the row count the gate pins, so it is raised separately rather than guessed here.
4. **A corrupt notes key has no banner.** `readNotes` reports `corrupt` and `App` keeps the archive key, but
   only the items banner is rendered.
   → **Ruled: patch now**, identical to the items banner: `Dữ liệu ghi chú có phần bị hỏng` plus the archive key
   behind `?dev=1`.
5. **`Không tìm thấy ghi chú phù hợp.` is printed on a device with zero notes and no search text.** It reads
   as a missed search. New copy needs a nod because the baseline moves.
   → **Ruled: deferred to T014**, which re-shoots baselines anyway. Split into two sentences: zero notes with an
   empty search becomes `Chưa có ghi chú nào. Bấm “Ghi chú mới” để thêm.`, while a keyword that matches nothing
   keeps the current line.
6. **The status-bar clock and the now-card minutes go stale.** They are read at render time; the screen only
   re-renders on an action or on the pomodoro's own beat. A per-minute tick is a design call, not a bug fix.
   → **Ruled: deferred to T014 or a small UX row.** A timer aligned to the top of the minute
   (`60_000 - (Date.now() % 60_000)`) with a `visibilitychange` listener, and no one-second interval while the
   pomodoro is idle.
7. **`groupSlotFor` vs SPEC §6's `groupColorFor`.** The shipped name stayed; the spec prose is the drift.
   → **Ruled: fix `docs/SPEC.md` §6 to the shipped name**, with the commit that closes T010 or at the head of
   T011. Still owed — this branch carries the registry flip, so say the word and it rides along.
8. **Settings still prints `Khoá tempinum:v1:theme`** while nothing writes that key (T014).
   → **Ruled: leave it for T014**, the row that owns theme persistence and `src/appearance.ts`.

## Rollback

`git revert` of this branch's squash commit removes: `src/usePomodoro.ts`, `src/usePomodoro.test.ts`,
`src/theme.ts`, `src/theme.test.ts` (all four are new files the revert must delete, not just un-edit),
`docs/tasks/T010-real-data.md`, and the 22 replaced PNGs under `docs/ui/baseline/`; it restores
`src/mock.ts`, and reverts `src/App.tsx`, `src/index.css`, `src/time.ts`, `src/time.test.ts`,
`src/templates.ts`, `src/templates.test.ts`, `src/pomodoro.ts`, `src/components/TemplateSheet.tsx`,
`src/components/ItemSheet.tsx`, `src/components/NotesPanel.tsx`, `src/components/PomodoroPanel.tsx`,
`src/components/SettingsPanel.tsx`, `src/components/NowCard.tsx`, `src/components/ItemRow.tsx`,
`src/components/DayTabs.tsx`, `src/components/GroupChips.tsx` and the `docs/SPEC.md` owner line. The registry
row returns to `TODO` with an empty PR cell, and `T009` returns to `DOING | PR #10`.
