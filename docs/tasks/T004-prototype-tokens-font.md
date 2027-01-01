# T004 — vendored prototype, token ladder, self-hosted font

Registry row: `docs/TASKS.md` T004. Acceptance: `npm run build` clean, the inline-hex law FAILs on
a seeded fixture and then reverts, no font/CDN call leaves the device.

## What landed

- `docs/ui/prototype.html` — the owner's prototype, vendored byte-for-byte, 110,639 B.
- `docs/ui/prototype.sha256` — `21d6487f15615175b6b8bee96aba1994a369aaa68cc49789ed40a2c83dee306c`,
  read by the gate's `token law` step. The prototype is a static reference, never a runtime asset.
- `src/index.css` — `@import "tailwindcss" source(none)` + two `@source` roots, six `@font-face`
  blocks, `@theme static` with the light ladder, and a `[data-theme="dark"]` override block:
  64 `--md-*` declaration lines (32 names × 2 themes), hex-for-hex identical to the prototype.
- `index.html` — `<html lang="vi" data-theme="light">`, so the attribute the ladder switches on is
  real from the first render and T014 only has to change its value.
- `public/fonts/` — six woff2 subsets + `OFL.txt` (approved as a new top-level directory by the
  owner on 2027-01-01, because house rules L103 makes a new top-level directory a `RED` ask).

## Measured 2027-01-01

| Thing | Value |
| --- | --- |
| prototype | 110,639 B, sha256 `21d6487f…306c`, 32 unique `--md-*` over 64 declarations |
| token transcription | light hexes identical to the prototype: yes; dark: yes (script diff, not eyeball) |
| woff2 per file | 400 latin 21,168 · 400 viet 11,532 · 600 latin 22,032 · 600 viet 12,176 · 700 latin 22,152 · 700 viet 12,468 |
| fonts in `dist/` | **101,528 B** against the 110,000 B cap → **8,472 B headroom** |
| css in `dist/` | 7,800 B against 35,000 (was 26,491 B before `source(none)` — see below) |
| js / total in `dist/` | 218,456 B / 332,593 B against 305,000 / 450,000 |
| gzip of fonts | 101,848 B — **larger than raw**, woff2 is already compressed, so no cap relief there |
| browser proof | `--md-surface` = `#f4f7fb` light → `#1f2530` with `data-theme="dark"` → back; all 6 faces `loaded`; `performance.getEntriesByType('resource')` = 8 URLs, every one `localhost:4185` |

## Decisions and their authority

- **Weights 400/600/700, `latin` + `vietnamese` only.** Owner pin 2026-12-30 ("3 weights, ~102 KB").
  Measured today from Google Fonts v12: 4 weights × 2 subsets = 135,592 B, which **breaks** the
  fonts cap, so the pin is load-bearing and not cosmetic.
- **`w500` is the weight that got dropped.** In the prototype census `font-medium` (500) appears 10
  times against `font-semibold` 82 and `font-bold` 41; CSS font matching resolves a missing 500 to
  600, so those ten sites render at 600 rather than synthesising a face. Re-measured per-subset:
  dropping 400/600/700 instead would cost 102,892 / 101,384 / 100,972 B — 500 is the cheapest cut
  and the least used.
- **`@theme static` is required, not stylistic.** Tailwind v4 drops theme variables no literal
  utility references; the ladder is consumed through `var()` and (from T005) runtime-built strings,
  so without `static` the whole ladder disappears from `:root` and elements render transparent.
- **`source(none)` + two explicit `@source` roots.** Automatic content detection walks the work
  tree, and `docs/ui/prototype.html` on its own contributed ~18,691 B of dead utilities to the
  bundle (26,491 → 7,800 B measured). The same walk would later re-scan the copy of `dist/` inside
  `android/` (T011), so the roots stay explicit.
- **OFL.txt ships inside `public/fonts/`.** Be Vietnam Pro is SIL OFL 1.1; the licence text travels
  with the font into the APK. It is `.txt`, so it counts toward `total` only, not the fonts cap.

## Gate changes this row makes live

`token law` (owned by T004, previously `SKIP (T004 not DONE)`) now scores three things: an undeclared
`--*` use, inline hex in any `.tsx`, and the prototype sha256 pin. New step `offline assets`
(also T004) reads the built `dist/**.html` + `dist/**.css` for loadable off-device references only —
bundled React carries `www.w3.org` namespace literals that are strings, never fetches, so a plain
URL grep over `dist/` would be noise.

## Out of scope

- No screen is styled and no `--color-*` utility mapping is declared yet: `src/index.css` is owned
  by T004 **and** T005 (spec §3), and the 4 tabs + 4 sheets add their tokens when the classes need
  them. `--bg-outer`, `--card-bg`, `--nav-bg`, `--sheet-bg`, `--toast-bg`, `--bezel-*`, `--now-card-*`
  and `--m3-ease` are the prototype's non-`--md-*` set and belong to T005.
- Baseline screenshots under `docs/ui/baseline/` are T005's Manual AC.
- The 8 type roles and the tonal-monotonicity re-check are T014.

## Re-measuring

```sh
bash tools/verify.sh                 # token law + offline assets score once this row is DONE
sha256sum docs/ui/prototype.html     # must equal docs/ui/prototype.sha256
npm run build && find dist/fonts -type f -exec wc -c {} + | tail -1
```
