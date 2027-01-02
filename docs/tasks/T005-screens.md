# T005 — 4 tabs + 4 sheets on the mock adapter

Registry row: `docs/TASKS.md` T005. Acceptance: every screen at 390×844 with mock data plus the
`MÔ PHỎNG` label, baseline screenshots under `docs/ui/baseline/`, and parity against the prototype
as **Manual AC** — no machine can inspect it.

## What landed

- `src/mock.ts` — the screen mock: `MOCK_ITEMS` (8), `MOCK_NOTES` (3), `MOCK_TEMPLATES`
  (student + worker, 12 blocs each), pomodoro state, the 8 slot names, the toast and limit
  constants, the Monday-first week order `MONDAY_FIRST`, and the display helpers the prototype
  carried (`toMin`, `dayRangeLabel`, `remindText`, `fmtStamp`). Values and copy only, no logic.
  Owned by this row and deleted by T010.
- `src/types.ts` — added `TemplateBloc` and `TemplateKey`; the §6 contract types are untouched.
- `src/components/` — exactly the eleven files spec §3 names: `icons`, `DayTabs`, `GroupChips`,
  `ItemRow`, `NowCard`, `ItemSheet`, `NotesPanel`, `PomodoroPanel`, `SettingsPanel`,
  `TemplateSheet`, `ToastStack` (1,222 lines after both owner passes, 1,171 at the first).
  `note-sheet` lives inside `NotesPanel`,
  `export-sheet` inside `SettingsPanel`. No account file, no auth sheet.
- `src/App.tsx` — the composition root: status bar, the schedule tab (banner, `NowCard`, `DayTabs`,
  `GroupChips`, `ItemRow`, empty state, FAB), the other three tabs, the 4-entry bottom nav, the
  home indicator, `ItemSheet` + `TemplateSheet`, and `ToastStack`.
- `src/index.css` — the prototype's non-`--md-*` set (`--bg-outer`, `--card-bg`, `--nav-bg`,
  `--sheet-bg`, `--toast-bg`, `--now-card-*`, `--card-shadow`, `--m3-ease`) plus the `--vt-x/--vt-y`
  reveal origin, the `--color-*`
  aliases that make `bg-surface` / `text-on-primary-container` / `stroke-primary` exist, the
  component layer (`.m3-card`, `.m3-switch*`, `.sheet-*`, `.toast-enter`, `.pomo-ring`,
  `.edge-fade-x`, `.no-scrollbar`, `.app-scroll`), and `.slot-0…7` / `.slot-0-dot…7-dot` in both
  themes.

## Measured 2027-01-02 (first pass, before the owner's screen review)

| Thing | Value |
| --- | --- |
| gate | `GATE: PASS (9 pass, 1 skip)` — first real run of `token law` and `offline assets` |
| token law | 79 declared tokens, 0 undeclared uses, 0 inline hex in any `.tsx`, pin matches |
| css in `dist/` | **34,325 B against the 35,000 B cap → 675 B headroom** (was 7,800 B at T004) |
| js in `dist/` | 272,266 B against 305,000 · total 412,928 B against 450,000 |
| fonts | 101,528 B, unchanged by this row |
| built CSS shape | 427 rules, 3,680 B `:root` theme block, 1,150 B dark block, the rest utilities |
| network at 390×844 | 9 requests, every one `localhost:4173` except one browser-internal `data:` URI |
| console | no messages |
| baseline | 22 PNG at 390×844, 1,375,596 B total, 11 screens × 2 themes |

## The owner's five fixes on top of the clone

Asked for on 2027-01-02, landed in commit `7c823b0`, and the whole baseline set was re-shot against
that build.

| Thing | Before | After |
| --- | --- | --- |
| gate | `PASS (9 pass, 1 skip)` | `PASS (9 pass, 1 skip)` |
| css in `dist/` | 34,325 B · 675 B headroom | **34,832 B · 168 B headroom** |
| js in `dist/` | 272,266 B | 273,333 B against 305,000 |
| total | 412,928 B | 414,502 B against 450,000 |
| declared tokens | 79 | 81 — `--vt-x` and `--vt-y` joined the ladder |
| gzip css (information only) | — | 7,806 B |
| baseline | 22 PNG, 1,375,596 B | 22 PNG, 1,338,680 B |

- **Day strip** — listed Monday first and Sunday last, and it is a real horizontal scroller: seven
  chips measure 411 px inside a 355 px strip at 390 px, so the tail is reached by dragging instead
  of sitting cut off. The selected chip scrolls to the centre on mount and on every change.
- **Pomodoro** — the tick derives from a deadline (`endsAt`) rather than subtracting one second per
  interval, which is what made the counter read a second behind the wall clock.
- **Toast** — the ttl bar animates now. It was a static full-width strip; it runs linear from
  `scaleX(1)` to `scaleX(0)` over `MOCK_TOAST.ttlMs`, the same constant that schedules dismissal.
- **Dev-only strings** — the notification id pill, the `1000 + slot×10 + day` formula card, the
  `tempinum:v1:theme` key and the corrupt archive key left the UI and come back behind `?dev=1`,
  which is how the checks below still read them.
- **Theme switch** — the background expands as a circle from the control that was pressed, through
  `document.startViewTransition`.

## Browser verification of the five fixes (structural, not pixels)

Same `#root` pin at 390×844, same `npm run preview`, every state reached by a real click:

- strip order reads `T2 6 · T3 7 · T4 5 · T5 7 · T6 7 · T7 4 · CN 3`, `scrollWidth/clientWidth` is
  411/355, `scrollLeft` reaches 56, `touch-action: auto`, `overscroll-behavior-x: contain`;
- pomodoro: with 1496 s on screen, samples taken at 1799 ms and 2799 ms read `24:55` and `24:54`,
  which is exactly `ceil(endsAt − now)`; pause freezes the number and resume continues from it;
- toast: seeking the bar gives `scaleX 0.5` at 3000 ms and `0.1` at 5400 ms of a 6000 ms ttl, and a
  sample taken 900 ms after the click reads `matrix(0.8527…)` — 1 − 0.9/6;
- dev strings: `?dev=1` shows `Alert ID #950`, `1000 + 9×10 + 6 = 1096`, `tempinum:v1:theme` and
  `khoá: tempinum:v2:items:corrupt:1766985240000`; without the flag none of them is in the tree and
  no `<code>` element survives in the corrupt banner;
- theme reveal: `startViewTransition` is called once and `--vt-x/--vt-y` carry the click point
  (538px/151px); a scripted click, which reports no coordinates, falls back to the pressed button's
  centre (303px/151px) instead of the corner of the screen.

## The owner's second pass (2027-01-02): one week order, a strip that fits

Asked for after reading the first baseline set. The css cap stayed at 35,000 B and
`tools/bundle-budget.json` was not touched (L24-lite, L25).

| Thing | After the five fixes | After this pass |
| --- | --- | --- |
| gate | `PASS (9 pass, 1 skip)` | `PASS (9 pass, 1 skip)` |
| css in `dist/` | 34,832 B · 168 B headroom | **34,809 B · 191 B headroom** |
| js in `dist/` | 273,333 B | 273,418 B against 305,000 |
| total | 414,502 B | 414,564 B against 450,000 |
| declared tokens | 81 | 81 |
| day strip | 411 px in a 355 px box, panned | **355 px in 355 px, all seven fit** |
| baseline | 22 PNG, 1,338,680 B | 22 PNG, 1,339,103 B |

- **One week order.** `MONDAY_FIRST` moved out of `DayTabs` into `src/mock.ts` beside `DAY_LABELS`,
  and the item sheet's `Thứ lặp lại` row maps over it, so the strip and the picker cannot drift.
  Every button still carries its own `getDay()` index (`data-day` / `data-fd`), so `src/types.ts` and
  the `daysOfWeek` a save produces are untouched.
- **Density.** `px-3 → px-2` and `gap-1.5 → gap-1` take the strip from 411/355 to 355/355, so nothing
  is clipped at 390 px. `overflow-x-auto` and `overscroll-x-contain` stay for a narrower device.
- **No edge fade over a strip that fits.** `edge-fade-x` left `DayTabs`, where the mask dimmed the
  outer ~10 px of the first and last chip. `GroupChips` still overflows and still uses the class, so
  the rule costs the same as before.
- **Centring stopped borrowing the page scroller.** The effect writes `scrollLeft` on the strip
  instead of calling `scrollIntoView`, which at this density has nothing left to scroll and would
  move the content scroller holding it. Dropping that call is also where the css saving came from:
  Tailwind had scanned the `inline:` object key out of the old call and emitted a dead
  `.inline{display:inline}` rule — 23 B, the whole difference.

## Browser verification of the second pass

Same `#root` pin at 390×844, same `npm run preview`, every state reached by clicking a real control:

- strip reads `T2 6 · T3 7 · T4 5 · T5 7 · T6 7 · T7 4 · CN 3`, `scrollWidth/clientWidth` is now
  **355/355** (was 411/355), `scrollLeft` stays 0, the last chip ends at x=354.8 inside the box, and
  the content scroller reports `scrollWidth === clientWidth` with `scrollLeft 0` — nothing to pan;
- chip boxes measure 42.8–47.1 × 30–32 px on a 4 px gap (was ~53 px wide at the same height);
- clicking `CN` selects `data-day="0"` and swaps the list to the Sunday items without moving the strip;
- the picker renders `T2 T3 T4 T5 T6 T7 CN`; opened with Sunday selected it highlights `CN`
  (`data-fd="0"`) and with `?dev=1` the formula reads `1000 + 9×10 + 0 = 1090`;
- toggling `CN` off and `T7` on gives `1000 + 10×10 + 6 = 1106`, and saving that item lifts the `T7`
  chip from 4 to 5 while the row shows under T7 only — under CN it is absent and the CN count stays 3,
  so no day shifted on its way through the contract;
- opened off the FAB with today (Saturday) selected, the picker highlights `T7` in both themes.

## The owner's third pass (2027-01-02): the group row wraps instead of panning

Reported from a screenshot: with five groups on screen the row ended at a chip cut by the frame —
`Tất cả · 7 · Sức khỏe · 1 · Học tập · 2 · Dự…`. The day strip could be repaired by density because a
week always has seven days; a schedule has as many groups as its owner types, so no padding value makes
that row fit. It wraps now.

| Thing | After the second pass | After this pass |
| --- | --- | --- |
| gate | `PASS (9 pass, 1 skip)` | `PASS (9 pass, 1 skip)` |
| css in `dist/` | 34,809 B · 191 B headroom | **34,626 B · 374 B headroom** |
| js in `dist/` | 273,418 B | 273,385 B against 305,000 |
| total | 414,564 B | 414,348 B against 450,000 |
| declared tokens | 81 | 81 |
| gzip css (information only) | 7,806 B | 7,748 B |
| group row, busiest day | 519 px in 355 px, 164 px hidden | **355/355 px, two lines, none hidden** |
| baseline | 22 PNG, 1,339,103 B | 22 PNG, 1,342,909 B |

- **`flex-wrap` replaces the scroller.** `overflow-x-auto no-scrollbar edge-fade-x` left the container
  and `px-3 → px-2` narrowed the chips. The row is 32 px tall while one line holds the groups and 64 px
  when it wraps: a five-group day spends one extra line of vertical space to stop hiding a chip that
  only a pan would reveal.
- **`.edge-fade-x` is deleted from `src/index.css`.** `DayTabs` dropped the mask in the second pass and
  `GroupChips` was its last user, so the rule was dead in `src/` while still shipping in every build.
  The pinned prototype is the only file that still names it. A hand-written component rule costs bytes
  whether or not a class uses it, unlike a utility.
- **Net 183 B back to the cap** (34,809 → 34,626): the deleted rule and the dropped `overflow-x-auto`
  outweigh the added `flex-wrap`. No per-rule split is claimed — the build is the only honest ledger.

## Browser verification of the third pass

Same `#root` pin at 390×844, same `npm run preview`, every state reached by a real click:

- each of the seven day chips was clicked, and every child rect of the row compared against the row
  rect: `scrollWidth === clientWidth` on all seven (355/355, 358/358 where the content column is
  wider), zero chips crossing the edge, `overflow-x: visible` — the row cannot pan, so nothing is out
  of reach;
- chip counts per day, `Tất cả` included, are 5, 5, 5, 5, 5, 4, 4 and all seven wrap to two lines
  (row height 64 px); the busiest case is the one that used to need 519 px;
- `?mock=empty` keeps the row to one line (`Tất cả · 0`, 32 px) and `?mock=corrupt` too
  (`Tất cả · 1 · Học tập · 1`), so a schedule with few groups is not penalised;
- the list still ends clear of the nav: on `T7` the fourth card `Ôn bài & nghỉ ngơi` is whole, the FAB
  does not cover its switch, and the `MÔ PHỎNG` label is unchanged.

## Reduced-motion: what the script guard does and does not cover

Checked because the circular reveal is why the guard moved to script. `git grep` for the preference
over every commit in the repository matches `src/App.tsx` only: no `@media` block was ever committed,
so nothing was lost, and the guard still covers the reveal — the only motion that pass added.

Still unguarded, and unguarded before this row too: the `html, body` background and colour fade
(220 ms), `.sheet-backdrop` opacity (220 ms) and `.sheet-panel` translateY (280 ms), `.toast-enter`
(220 ms) plus the ttl bar's inline `toastCountdown`, `.pomo-ring` (450 ms), `.m3-card`, `.now-card`,
`.m3-switch*`, and every `transition active:scale-*` on chips, buttons, the FAB and the nav.

Two guards were priced against a real build rather than estimated, then reverted. Both are re-measured
on this pass, because the base moved from 34,832 B to 34,626 B:

| Variant | css in `dist/` | Cost | Against 35,000 B |
| --- | --- | --- | --- |
| durations of `.01ms` on `*`, `::before`, `::after` | 34,823 B | +197 B | fits, 177 B left |
| the same two properties on eight named component classes | 34,843 B | +217 B | fits, 157 B left |

The first used to break the cap (35,006 B, 6 B over) and no longer does; the second used to leave 18 B
and now leaves 157 B. The named list costs more than the wildcard because eight class selectors are
longer than `*, *::before, *::after` — the coverage gap is not a discount.

The choice is still functional, not budgetary: a guard matching `*` also freezes the ttl bar, the one
motion on screen that carries information, while the named list leaves `.m3-switch*` and every Tailwind
`transition active:scale-*` uncovered. Neither is bought here. Both are recorded as T014 debt below.

## Browser verification actually performed (structural, not pixels)

Driven through `evaluate_script` against `npm run preview`, with `#root` pinned to exactly
390×844 (`transform: translateZ(0)` so the `position: fixed` sheets resolve inside the box):

- all four tabs render their mock content; bottom nav has 4 entries and no account/cloud tab;
- theme button flips `data-theme` to `dark` and back;
- `Xuất JSON` opens `Xem trước JSON (version: 4)` with `"app": "tempinum"`, `"version": 4` first;
- `Chọn lịch mẫu` → `Người đi làm` shows all four buckets, `Áp dụng` toasts
  `Đã nối thêm 12 bloc (4 báo thức), giữ nguyên slot cũ.` and the day list goes 4 → 16 rows;
- a row click opens `Chỉnh sửa mục lịch` prefilled, the formula reads `1000 + 9×10 + 0 = 1090`;
- `Tạo mới` opens `Ghi chú mới`, the counter tracks `28/500`, save toasts `Đã thêm ghi chú.`;
- `?mock=corrupt` renders the archive banner naming `tempinum:v2:items:corrupt:1766985240000`;
- the `MÔ PHỎNG` label is present in the tree on every tab and above every sheet.

**The PNG files.** 22 captures are committed under `docs/ui/baseline/`: 4 tabs + 4 sheets + toast +
`empty` + `corrupt`, in `-light` and `-dark`, each exactly 390×844, 1,342,909 B in total, and no two
of them byte-identical. They were re-shot on 2027-01-02 after the five fixes above, because the first
set showed the Sunday-first strip, the alert id pill and the formula card; eight again after the second
pass; and eight again after this one — `schedule`, `empty`, `corrupt`, `toast`, both themes: the frames
that carry the group row. `item-sheet` is not among them, because its panel starts at y=217 and covers
the row.

Two defects in the previous set surfaced while working out which frames to re-shoot, and both are
closed here. `toast-light` had **no toast in the frame**: the capture caught the schedule screen after
the 6,000 ms ttl had dismissed it, so the file named `toast` proved nothing about the toast. And
`toast-dark` still showed the pre-second-pass group row, so "the other fourteen are byte-identical" was
wrong for the `toast` pair — the toast sits over the schedule tab, which the density pass had changed.

Frames are taken through the in-app browser, which only yields a surface while its tab is the frontmost
one: `visibilityState=hidden` with `outerWidth=0` while the Qoder window itself is mapped and focused
on the active workspace means the panel is backgrounded, not the app. Every state change is a click on
the real control (nav, FAB, `Chọn lịch mẫu`, `Xuất JSON`, `Tạo mới`, the `Tối` radio, the `Báo thức`
pill that pushes the toast) — no attribute was set by hand. `item-sheet` is the **add** flow
(`Thêm mục lịch mới` off the FAB), not the edit flow. One capture pitfall surfaced and was fixed while
re-shooting: a tool-driven click on the FAB scrolled the document about 250 px, so the first
`item-sheet-light` frame cut the sheet at the top and showed `--bg-outer` below it; every frame is now
taken with `#root` asserted at `[0,0,390,844]` and the document scroll at 0. Parity against the
prototype remains **Manual AC**: these files are the evidence a human compares, not a machine check.

## Decisions and their authority

- **No `.phone-frame`, no outer inspector bar.** The app *is* the device screen; the bezel and the
  `Sáng / Tối / Tự động` + `Có dữ liệu / Trống / Lỗi corrupt` bar were prototype inspection chrome
  for a desktop browser. 390×844 is a viewport condition, verified by emulation.
- **`?mock=empty|corrupt` replaces the data-state buttons.** Those two states have no in-app trigger
  until the real datastore exists, and the baseline needs them. The parameter is read once in
  `src/mock.ts` and disappears with the file at T010.
- **Sheets are `position: fixed`, not `absolute`.** The prototype's sheets cover the whole frame
  including the nav; `main` is `relative overflow-hidden`, so an `absolute inset-0` sheet mounted
  inside a tab would be clipped to the content area. `fixed` escapes that box and matches.
- **Slot colours are classes, not variables.** `.slot-N` / `.slot-N-dot` carry literal hexes in
  `src/index.css`, so a component only ever builds a class name. A runtime-assembled custom property
  name reads to the token law as an undeclared token, which is the failure this row had to design
  around.
- **`@theme static` still earns its place.** The `--md-*` ladder is consumed through `var()` in the
  component layer rather than by literal utility names, so tree-shaking would still delete it.
- **The gesture layer is deferred.** `ToastStack` renders the stack and the ttl bar; swipe-to-dismiss
  and hold-to-pause belong to `src/toastDrag.ts` + `src/useToasts.ts` (T009). The pomodoro tick lives
  in `src/App.tsx` for the same reason and moves to `src/pomodoro.ts` at T007.
- **Monday first lives in a display order, not in `DAY_LABELS`.** `MONDAY_FIRST = [1,2,3,4,5,6,0]`
  reorders the display while every count and selection still travels as the real `getDay()` number, so
  the contract in `src/types.ts` is untouched. Both day rows on screen — the strip and the item sheet's
  picker — map over that one array, which sits in `src/mock.ts` beside `DAY_LABELS` and leaves with it
  at T010.
- **The week order departs from the prototype on purpose.** `docs/ui/prototype.html` renders both day
  rows Sunday first (lines 1200 and 1299); the file is sha256-pinned and was not edited. The app shows
  Monday first in both places, so a parity read of `schedule`, `empty`, `corrupt` and `item-sheet`
  should treat that as the owner's call, not as drift.
- **Dev strings are gated, not deleted.** `DEV_INFO` in `src/mock.ts` reads `?dev=1` once, the same
  way `?mock=` reads its mode, so a verification run can still name the notification id and the
  storage key. Both constants leave with `src/mock.ts` at T010.
- **The circular reveal was paid for out of the css cap.** It first measured 35,436 B against a
  35,000 B cap, and `tools/bundle-budget.json` is owner-owned (L24-lite), so the budget came from
  polish instead: scroll snap (`snap-x snap-proximity snap-center`, 350 B with its `@property` and
  reset entry), the desktop-only `cursor-grab` pair, and a `prefers-reduced-motion` block whose guard
  now runs in `prefersReducedMotion()` in `src/App.tsx`. The toast bar's `transform-origin` and
  animation shorthand moved into the element's `style` attribute, which is free to the stylesheet.
  Nothing was loosened in the gate and no cap was invented (L25).
- **A JSX comment is Tailwind input.** The first build of the group-row change measured 36,023 B —
  1,214 B more than wrapping explains, and over the cap. The cause was the word `filter` sitting in a
  comment I had just written: `@source` scans the whole file, so the prose token became a utility
  candidate and Tailwind emitted `.filter{filter:var(--tw-blur,)…}` plus twelve `@property --tw-*`
  registrations. `inline:` inside the old `scrollIntoView` call did the same thing for 23 B. Rewording
  a sentence is free here; the emitted rule is not. Any row that adds classes should read the css delta
  against the visible change before accepting it.

## Debt recorded against T014

The css cap has **374 B** left (34,626 of 35,000 — up from 191 B because the dead `.inline` rule and
the dead `.edge-fade-x` rule both went away), and every later row adds classes; this row's five fixes
alone cost 1,111 B before the polish was cut. The cap stays 35,000 B: `tools/bundle-budget.json` is
owner-owned and was not edited (L24-lite), and no threshold was invented (L25). T014 carries the debt
(`re-check tokens + type scale on real screens`), in this order:

1. **Type scale.** The screens use ~20 distinct `text-[Npx]` arbitrary values, `text-[10px]` through
   `text-[48px]`; a real scale collapses them into a few utilities, and it is the only item here that
   pays css back rather than spending it.
2. **Reduced-motion guard.** Priced above on this build: +197 B for the blanket rule or +217 B for the
   eight named classes. Both fit now (177 B / 157 B left); the blanket one did not fit at all before,
   and the named one had 18 B. So this is the owner's functional call, not a budget one: the wildcard
   freezes the ttl bar, the named list leaves the Tailwind utilities uncovered.
3. **Scroll snap on the day strip.** Wants its 350 B back. Now a narrower question than it was: the
   strip fits 390 px, so snap only matters on a device where it still pans.

Two things stay open as the owner's visual call rather than as risk:

- **Touch target.** The chips measure 42.8–47.1 × 30–32 px, so the horizontal pitch (~49 px) is
  comfortable while the vertical box is 32 px against Android's 48 dp. The height comes straight from
  the prototype (`px-3 py-1.5`, line 1203) and this pass changed only the width, so no target got
  worse; reaching 48 px means `py-3.5`, which lifts the whole strip 16 px and moves it further from the
  prototype's density.
- **Group chips are smaller still.** They measure 75–102 × 28 px (`py-1`, taken from the prototype and
  untouched by this pass — only `px-3 → px-2` moved). Wrapping changed how many are reachable, not how
  big the target is; the same `py` decision covers both rows.
- **Closed sheets stay in the a11y tree.** `.sheet-backdrop` is `pointer-events: none` when closed but
  neither `aria-hidden` nor `inert`, so a screen reader still reads `Thêm mục lịch mới` and
  `Thời gian biểu mẫu` on every tab. Cheap in markup, and it changes what the tree reports, so it is
  listed here instead of done here.

## Owner verdict

The owner locked the interface on 2027-01-02 and squash-merged PR #5 as `9519d68`. Manual AC — parity
against `docs/ui/prototype.html` read through the 22 frames under `docs/ui/baseline/` — is a human call,
so this line is the only place it can exist: no machine check covers it. The T014 debt list and the two
open visual calls above stay open with the row.

## Out of scope

- No persistence: nothing reads or writes `localStorage` yet (T006), and `tempinum:v1:theme` is
  held in React state only.
- No `tab-account`, no `auth-sheet` (spec §7 says explicitly they are not built).
- No component smoke test — jsdom is rejected by design; UI proof is the browser pass above plus
  the human-eye baseline.

## Re-measuring

```sh
bash tools/verify.sh
npm run build && find dist -name '*.css' -exec wc -c {} +
npm run preview -- --port 4173 --strictPort   # then open /?mock=corrupt and /?mock=empty
```
