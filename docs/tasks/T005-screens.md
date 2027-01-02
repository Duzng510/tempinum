# T005 — 4 tabs + 4 sheets on the mock adapter

Registry row: `docs/TASKS.md` T005. Acceptance: every screen at 390×844 with mock data plus the
`MÔ PHỎNG` label, baseline screenshots under `docs/ui/baseline/`, and parity against the prototype
as **Manual AC** — no machine can inspect it.

## What landed

- `src/mock.ts` — the screen mock: `MOCK_ITEMS` (8), `MOCK_NOTES` (3), `MOCK_TEMPLATES`
  (student + worker, 12 blocs each), pomodoro state, the 8 slot names, the toast and limit
  constants, and the display helpers the prototype carried (`toMin`, `dayRangeLabel`,
  `remindText`, `fmtStamp`). Values and copy only, no logic. Owned by this row and deleted by T010.
- `src/types.ts` — added `TemplateBloc` and `TemplateKey`; the §6 contract types are untouched.
- `src/components/` — exactly the eleven files spec §3 names: `icons`, `DayTabs`, `GroupChips`,
  `ItemRow`, `NowCard`, `ItemSheet`, `NotesPanel`, `PomodoroPanel`, `SettingsPanel`,
  `TemplateSheet`, `ToastStack` (1,171 lines). `note-sheet` lives inside `NotesPanel`,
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
`empty` + `corrupt`, in `-light` and `-dark`, each exactly 390×844, 1,338,680 B in total. They were
re-shot on 2027-01-02 after the five fixes above, because the first set showed the Sunday-first strip,
the alert id pill and the formula card. They are taken through the in-app browser, which only yields a
surface while its window is on the visible workspace; the first attempt failed with
`viewport=0x0, visible=false` and a later one with `visibilityState=hidden`. Every state change is a
real click on the running app (nav, FAB, `Chọn lịch mẫu`, `Xuất JSON`, `Tạo mới`, the `Tối` radio) —
no attribute was set by hand. `item-sheet` is the **add** flow (`Thêm mục lịch mới` off the FAB), not
the edit flow. Parity against the prototype remains **Manual AC**: these files are the evidence a
human compares, not a machine check.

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
- **Monday first lives in the strip, not in `DAY_LABELS`.** `MONDAY_FIRST = [1,2,3,4,5,6,0]` reorders
  the display while every count and selection still travels as the real `getDay()` number, so the
  contract in `src/types.ts` and the item sheet's own picker are untouched. The picker is still
  Sunday-first; unifying it is an owner call, not a bug fix.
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

## Open risk for the owner

The css cap has **168 B** left, down from 675 B, and every later row adds classes — this row's five
fixes alone cost 1,111 B before the polish above was cut. T014 (`re-check tokens + type scale on real
screens`) is the natural place to pay it back: the screen uses ~20 distinct `text-[Npx]` arbitrary
values that a real type scale would collapse, and scroll snap on the day strip wants its 350 B again.
Either T014 shrinks the CSS or the owner raises the cap in `tools/bundle-budget.json`; the agent will
not do the second silently (L24-lite).

Also open, and cheap: the day strip still cannot show all seven chips at 390 px (411 px of content in
a 355 px box). Panning solves it, but `px-3 → px-2` and `gap-1.5 → gap-1` would fit the whole week
with utilities that are already in the bundle, at the cost of drifting from the prototype's density.
That is a visual call for the owner, so it was not taken here.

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
