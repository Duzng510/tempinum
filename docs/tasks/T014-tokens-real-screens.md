# T014 — the screens read one scale, and both themes read one ladder

Registry row: `docs/TASKS.md` → **T014**. Branch `feat/t014-tokens-real-screens`, cut from `d53976b`
(T013, PR #15). PR **#16**.

T004 delivered the tokens and T005 cloned the screens, but the screens were built by copying a prototype
that had accumulated text sizes by accident. This row answers the acceptance question: after nine rows of
real wiring, does every screen still speak the one scale, and does the tonal ladder still run the right way
in both themes? It re-checks; it does not redesign. Every clause of the acceptance line is now
machine-scored by one gate step; the row's other work — theme persistence, the closed-sheet accessibility
guard, reduced motion, the two Notes sentences — is verified in a browser, and one part of it is not.

## The law this row exists for

`docs/SPEC.md` §7 closes T014 on one line — *8 type roles; the tonal ladder monotonic for both 2 themes;
the inline-hex law still PASSes; every form `noValidate`*. The gate step `scale and ladder` turns that into
six clauses:

| Clause | What the step reads |
| --- | --- |
| exactly eight `.t-*` roles, each with a size **and** a line box | the rules in `src/index.css` |
| no role used without a declaration behind it | the names used in `src/**/*.tsx` + `index.html`, compared to the declared eight |
| no text size outside the roles | `text-xs`…`text-9xl` and any arbitrary `text-[<number><unit>]` |
| no `leading-*` beside a role, no `tracking-*` beside the two roles that carry their own | the unlayered `.t-*` rules beat `@layer utilities`, so such a utility is silently dead, not merely redundant |
| every `<form>` carries `noValidate` | `src/**/*.tsx` |
| the six `--md-surface*` tokens strictly monotonic in WCAG relative luminance, **in both themes**, light descending and dark ascending | the `@theme static` block and the `[data-theme="dark"]` block |

The eight roles, measured out of `src/index.css`:

| Role | size / line box | also carries |
| --- | --- | --- |
| `t-micro` | 10 / 1.5 | — |
| `t-meta` | 11 / 1.5 | — |
| `t-label` | 12 / 16px | a 16px box, 2px shorter than `t-body`'s |
| `t-body` | 12 / 1.5 | — |
| `t-item` | 14 / 1.5 | — |
| `t-heading` | 16 / 1.5 | — |
| `t-title` | 21 / 1.25 | `-0.025em` |
| `t-display` | 48 / 1 | `-0.025em` |

`t-label` and `t-body` are the same size on purpose. Merging them into one 12px/1.5 role would have grown
about 62 pills and chips by 2px each, which moves every strip they sit in; the two families differ only in
the line box, so the line box is what the scale names. Weight stays a utility — the same size is bold in a
row title and regular under it.

## What landed

| File | Change |
| --- | --- |
| `src/index.css` | the eight role rules; a `prefers-reduced-motion` block; a comment naming why a closed sheet needs more than `opacity: 0` |
| 11 files under `src/` (`App.tsx` + ten components) | **109 text sites** moved onto the roles — 92 land pixel-identically, the rest by at most one pixel; the owner approved the 17 shifted sites (2027-01-02) |
| `tools/verify.sh` | the `scale and ladder` step, added to `CHECKS` and owned by this row |
| `src/appearance.ts` | new, 22 lines — `readThemePref`, `writeThemePref`, `resolveTheme` |
| `src/appearance.test.ts` | new, 6 tests |
| `src/App.tsx` | the theme pref is read from storage at boot and written on a press; the paint is the *resolved* theme; a `matchMedia` listener follows the system while the choice is `auto`; the clock is a minute-aligned tick with a foreground resync |
| `src/components/NotesPanel.tsx` | the two empty-state sentences T010 ruling #5 asked for |
| `src/components/{ItemSheet,NotesPanel,SettingsPanel,TemplateSheet}.tsx` | a closed sheet carries `aria-hidden` and `inert` |
| `docs/ui/baseline/*.png` | all 22 frames re-shot against the pinned 390×844 `#root` |
| `docs/SPEC.md` | §5 gains the scale-and-ladder law and names the step in the sequence |
| `README.md` | the status line moves to T013-merged / T014-on-branch |

`android/`, `package.json` and `tools/bundle-budget.json` are untouched.

## Failing-first ledger (L04)

Every clause above was seeded in a byte-identical copy of the tree (`/tmp/t014-tree`) with `T014` flipped to
`DONE` locally — the flip is *not* committed, because the registry law lands row N's `DONE` on row N+1's
branch — and the gate was run per seed. A seed only counts when the mutation itself is proven present in the
file before the run. The scratch tree was re-synced from the landed commit and the whole ledger re-run
against it, so these are the guards as they ship. Log `/tmp/t014-probe2.log`, all measured 2027-01-02.

Clean flipped tree first: `GATE: PASS (11 pass, 0 skip)` with `PASS scale and ladder (8 roles, 6-rung ladder
monotonic in 2 themes, forms noValidate)`.

| Seed | Mutation | The gate's own line |
| --- | --- | --- |
| M1 | a ninth role `.t-extra` | `the type scale has 9 role(s) in src/index.css, not 8` |
| M2 | `.t-micro` loses its `line-height` | `.t-micro declares no line-height` |
| M3 | `t-body` → `text-[12.5px]` in `ToastStack` | `text outside the type roles:` |
| M4 | `t-body` → `text-sm` in `GroupChips` | `text outside the type roles:` |
| M5 | `leading-tight` beside a role in `DayTabs` | `a role owns the line box, so a leading utility here would be silently overridden:` |
| M6 | `tracking-tight` beside `t-title` in `SettingsPanel` | `tracking set beside the role that already carries it:` |
| M7 | `noValidate` removed from the item form | `a form without noValidate hands validation to the engine:` |
| M8 | dark `--md-surface-high` → `#181D26` | `dark ladder step 4->5 does not lighten (0.0363842 -> 0.0121286)` |
| M9 | light `--md-surface-high` → `#F4F7FB` | `light ladder step 4->5 does not darken (0.831806 -> 0.927197)` |
| M10 | `--md-surface-lowest` renamed | `light has no --md-surface-lowest` (and `token law` goes red beside it) |
| M11 | an inline hex in a component | `inline hex in .tsx:` — scored by `token law`, which is the clause T014's AC says must still PASS |
| M12 | `.t-item` renamed to `.t-card` | `role used but not declared: t-item` |

Three more ladder mutations were run straight against the extracted awk to separate the clauses: a dark
`lowest` lifted above `base`, a light `high` set equal to `highest` (`does not darken (0.7045 -> 0.7045)`,
which is the equality case a non-strict check would wave through), and a deleted token.

**The probe found two dead guards, and they are the reason this ledger exists.** Written first, the step
passed a green tree for the wrong reasons:

- `for (r of hexes) {}` is not awk in any flavour — gawk 5.4.2 stopped on it, `2>/dev/null` swallowed the
  complaint, and the whole luminance clause emitted nothing. M8/M9/M10 all read `NO-GUARD`.
- the token key was normalised by stripping dashes while the lookup list kept them, so every read missed.
  Fixed, the clause reports the three mutations above.
- the arbitrary-size pattern ended in `\b` immediately after `]`, so `text-[12.5px]` — the exact case T005
  listed as the debt — could not match. M3 read `NO-GUARD` before the fix.
- the use-side comparison stripped `.t-` from the declared names but not from the used ones, which made the
  clean tree fail with all eight roles listed as undeclared.

`src/appearance.ts` was written after its suite: `npm run test -- src/appearance.test.ts` on the test file
alone returned `Test Files 1 failed / Tests no tests` (the module does not exist yet), measured 18:19.

## Measured on this machine (2027-01-02)

- `npm run test` → **14 files / 265 tests** green (was 13 / 259 at T013).
- `npm run typecheck` → exit 0. `inert={!open}` type-checks against React 19 without a cast.
- `bash tools/verify.sh` → `GATE: PASS (10 pass, 1 skip)`; the one skip is this row's own step, which is what
  the registry law wants until the flip lands on the T015 branch.
- Bundle against the T013 numbers: fonts 101528/110000 (unchanged) · css **34471 → 33756** · js
  300985 → 301365 · total 441793 → **441458** raw B. The scale pays **715 B** of css back and the
  reduced-motion block spends 106 B of it, so the css headroom goes 529 → **1,244 B** — the first T005 debt
  item that returned bytes rather than asking for them. No cap was touched (L25).
- **The scale, measured in a real browser rather than in the source.** Every element that owns a text node,
  on four tabs and three sheets in both themes (14 screens), computes to one of exactly seven sizes —
  10, 11, 12, 14, 16, 21, 48px — with **0** off-scale. Seven sizes for eight roles is correct: `t-label` and
  `t-body` share 12px and differ in the line box. The toast stack was swept separately: 11/16.5 and 12/18.
- Theme persistence, in the browser: a stored `dark` now boots `data-theme="dark"` (it did not before this
  row — the key was written by nobody and read by nobody); a stored `light` paints light against a system
  that prefers dark; a stored `auto` paints dark on this machine, which prefers dark; garbage (`"blue"`)
  falls back to `auto`; and pressing a radio is what writes the key, so a device nobody configured still
  holds no theme value.
- The closed-sheet fix, A/B'd in the accessibility tree: with `inert`/`aria-hidden` the tree is **322** lines
  and the sheet fields are absent; strip both attributes from the same DOM without reloading and it is
  **694** lines, with `Thời gian biểu mẫu` and the form fields exposed on every tab.
- The 22 baselines: all exactly 390×844, no two files sharing a hash. The pin is `html`/`body`/`#root` at
  390×844 with `#root` `position: fixed` **and** `transform: translateZ(0)` — without the transform a
  `position: fixed` sheet resolves against the real viewport (819×833 measured) and the crop comes back
  stretched. Each frame asserts rect `[0,0,390,844]` and document scroll `[0,0]` before it is captured.
- The dark set was re-shot once more after the first pass: the frames taken between the corrupt-archive
  seeding and the repair carried `Dữ liệu lịch có phần bị hỏng` and an empty day behind the sheets, which is
  not the canonical state a baseline is supposed to pin.

## Not measured

- **The reduced-motion block live.** The rule ships (`@media (prefers-reduced-motion:reduce){*{transition-duration:.01ms!important}.toast-enter{animation:none}}` is in the built css) and its content was read back,
  but this browser profile reports `no-preference` and the capture tool exposes no media emulation, so the
  frozen movement itself is a device check.
- **A mid-session system theme flip.** `matchMedia` hands out a fresh object per call here, so a synthetic
  `change` event cannot reach the listener the app registered; the boot-time resolution is proven, the
  follow-while-open is not.
- The countdown bar deliberately keeps its animation under reduced motion — it is the toast's time left made
  visible, and freezing it hides information rather than movement. That is a reading of the preference, and a
  device is where it gets checked.
- Anything on a phone: no Android SDK, no device on this machine (T016).

## Owner decisions on this row

- The 17 sites that shift by at most one pixel: **approved** (owner, 2027-01-02, in the same message that
  asked for the baselines to be re-shot off the pinned `#root`).
- `jsdom` stays rejected by design: the scale was scored in a real browser at 390×844, which is the only
  place a computed font size means anything.
- The theme key is written by a press and never by a read, which is what keeps T010 ruling #8 honest: the
  Settings sentence that names `tempinum:v1:theme` is now true instead of aspirational.

## Owed to the next row

- **T015 flips T014 to `DONE`** on its own branch with the PR number in `Notes/PR`; until then the step
  prints `SKIP scale and ladder (T014 not DONE)`.
- T015 splits `src/App.tsx` into screens and arms the pomodoro bell on id 950 at every phase change.
- **`src/syncGuard.ts` still has no caller, and the two documents disagree about who adds it.** SPEC §3 says
  the module "is wired into load and save from T014" and names T014's acceptance for it; `docs/TASKS.md`
  describes T014 as the token and scale re-check, and SPEC §8 gives the merge behaviour to T015. What T014
  did verify is the half that is already live: `loadArchive()` reports a corrupt schedule as corrupt rather
  than empty — the corrupt banner and the empty day are what the `corrupt-*.png` baselines now pin — but the
  revision stamping that stops an external writer's newer archive being overwritten is not wired, so the
  "Đồng bộ" button stays disabled. This row does not renumber or re-scope a registry row on its own (§10:
  row ids are permanent), so the call is the owner's: wire it at T015 or reword §3.
- Still open as the owner's calls, carried from T005 and unchanged by this row: the day-strip scroll snap
  (the strip fits 390px, so snap only matters where it still pans — and it now has 1,244 B of css to spend
  from), the 32px chip height against Android's 48 dp, and the header chip whose green dot is static and so
  claims agreement before a press.

## Yellow-light choices

- The eight role names are hard-coded in the gate as a count, not a list, so a ninth role and a rename are
  both caught from different sides; the names themselves are only compared between declaration and use.
- The ladder reads six tokens by name. Adding a seventh surface means editing the step, and the step fails
  loudly (`has no --md-surface-…`) rather than silently skipping it — which is the shape M10 proves.
- The clock tick re-renders the app once a minute even on a screen with no clock. It is the cheapest way to
  keep the header and the now-card honest, and the alternative — a per-second timer — was what T010 ruling
  #6 refused.
- `src/appearance.ts` is a new file inside `src/`, on the path `docs/SPEC.md` §3 already reserved in its
  inventory of the directory. It imports `store.ts` for the key name, so no second copy of
  `tempinum:v1:theme` exists to drift.

## Rollback

`git revert` of this branch's squash commit removes `src/appearance.ts`, `src/appearance.test.ts` (new files,
so a revert must delete them, not just un-edit), the `scale and ladder` step and its `CHECKS` entry, the
eight role rules and every `t-*` class the screens now carry, the theme persistence in `src/App.tsx`, the
minute tick, the two notes sentences, the `inert`/`aria-hidden` attributes and the reduced-motion block, and
restores the 22 baselines and the §5 law text. After it, `bash tools/verify.sh` must print
`SKIP scale and ladder (T014 not DONE)` again, because the step belongs to this row.
