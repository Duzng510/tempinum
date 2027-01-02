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
  `--sheet-bg`, `--toast-bg`, `--now-card-*`, `--card-shadow`, `--m3-ease`), the `--color-*`
  aliases that make `bg-surface` / `text-on-primary-container` / `stroke-primary` exist, the
  component layer (`.m3-card`, `.m3-switch*`, `.sheet-*`, `.toast-enter`, `.pomo-ring`,
  `.edge-fade-x`, `.no-scrollbar`, `.app-scroll`), and `.slot-0…7` / `.slot-0-dot…7-dot` in both
  themes.

## Measured 2027-01-02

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
`empty` + `corrupt`, in `-light` and `-dark`, each exactly 390×844. They were taken through the
in-app browser, which only yields a surface while its window is on the visible workspace; the first
attempt failed with `viewport=0x0, visible=false` and succeeded once the window was in front. Every
state change is a real click on the running app (nav, FAB, row switch, `Chọn lịch mẫu`, `Xuất JSON`,
`Tạo mới`, the `Tối` radio) — no attribute was set by hand. Parity against the prototype remains
**Manual AC**: these files are the evidence a human compares, not a machine check.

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
- **The gesture layer is deferred.** `ToastStack` renders the stack and a static progress bar;
  swipe-to-dismiss, hold-to-pause and the countdown timer belong to `src/toastDrag.ts` +
  `src/useToasts.ts` (T009). The pomodoro tick lives in `src/App.tsx` for the same reason and moves
  to `src/pomodoro.ts` at T007.

## Open risk for the owner

The css cap has 675 B left, and every later row adds classes. T014 (`re-check tokens + type scale on
real screens`) is the natural place to pay this down — the screen uses ~20 distinct `text-[Npx]`
arbitrary values that a real type scale would collapse. Either T014 shrinks the CSS or the owner
raises the cap in `tools/bundle-budget.json`; the agent will not do the second silently (L24-lite).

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
