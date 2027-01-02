# AGENTS.md — tempinum

- **Edition:** `vibe` (`HOUSE_RULES_VIBE.md` v1.12, copied verbatim at `docs/HOUSE_RULES.md`)
- **Profile:** `Mobile / embedded` (`android/`, `capacitor.config.ts`) + `UI app (web / desktop)` (web part: `src/`, `index.html`, `vite.config.ts`)
- **Host / OS / Shell:** GitHub (public), Linux CI, POSIX sh/bash
- **Merge method:** `squash`
- **Check command:** `bash tools/verify.sh`
- **Language:** tracked files, commits, PRs and gate output in English; product UI Vietnamese-only; reports to the owner in Vietnamese
- **Commit attribution:** forbidden — no `Co-Authored-By` or any other AI-attribution trailer

## Sources of truth

- `docs/SPEC.md` — product and engineering spec (product, stack, structure, data contract, gate, roadmap).
- `docs/HOUSE_RULES.md` — process law: verbatim copy of `HOUSE_RULES_VIBE.md` v1.12; never edited on the repo side (L24-lite).
- `docs/TASKS.md` — the only source of task `Status` (the gate reads it).
- Precedence: `docs/HOUSE_RULES.md` hard lines > this file > any skill.

## Stack

Vite + React 19 + TypeScript 7 (no compiler API, no tsserver), Tailwind CSS v4, Vitest 5, Capacitor 9 (Android). Pins and rationale: `docs/SPEC.md` §2 and `docs/adr/0001-stack.md`.

- `"private": true`, `"type": "module"`, Node >= 22.12 (CI runs 24).
- Import-extension pole: `module` / `moduleResolution` = `NodeNext` + `allowImportingTsExtensions: true` — every relative import carries its `.ts` / `.tsx` extension; `npm run typecheck` keeps the pole. Helper scripts in `tools/` are `.mjs`; never run a `.ts` file through `node`.
- Tests run in Vitest `environment: "node"`; jsdom is rejected by design (core logic is pure; UI is verified in a real browser at 390x844).

## Layout boundaries

- `src/` — flat application code. `src/` and `src/components/` are the only folders inside `src/` (no `src/lib`, no `src/hooks`). Tests `src/*.test.ts` sit next to the module they test.
- `src/components/` — UI components.
- `public/fonts/` — self-hosted Be Vietnam Pro woff2 subsets + `OFL.txt` (from T004; the owner approved this top-level directory on 2027-01-01, L103). 101,528 B against the 110,000 B fonts cap — a fourth weight or a `latin-ext` subset does not fit.
- `src/index.css` imports Tailwind with `source(none)` + explicit `@source` roots (`index.html`, `src/**/*.{ts,tsx}`) and declares the ladder in `@theme static`. Do not widen those roots to the work tree: `docs/ui/prototype.html` is a pinned reference, and automatic detection put ~18.7 KB of dead utilities into the bundle before the fix.
- `docs/` — spec, house rules, backlog, ADRs (`docs/adr/`), optional task docs (`docs/tasks/TNNN-<slug>.md`), UI prototype + baseline (`docs/ui/`).
- `tools/` — `.mjs` helper scripts, `tools/verify.sh` (the single gate; reports only, never modifies the tree) and `tools/bundle-budget.json` (the bundle caps the gate scores `dist/` against; owner-owned under L24-lite).
- `.github/workflows/` — `gate.yml` (required check `verify`) and `build-apk.yml` (post-merge APK build).
- `android/`, `capacitor.config.ts` — committed Android shell (from T011).
- Dependencies: `src/components/*` may import from `src/*.ts`; `src/*.ts` modules never import components (`src/*.test.ts` imports the module under test). `src/App.tsx` is the composition root and the only file outside `src/components/` that imports components — T015 splits it into screens. `tools/verify.sh` reads tracked files and the git index only.

## Commands

- `bash tools/verify.sh` — the single gate; the check list lives in the script, the verdict is the last line (`GATE: PASS (…)`, `GATE: FAIL (…)`, `GATE: SKIP (pre-init)`), exits 0/1/2 measured 2027-01-01.
- `npm ci` — install from the committed lockfile.
- `npm run dev` — Vite dev server.
- `npm run build` — production build to `dist/`.
- `npm run typecheck` — `tsc --noEmit`.
- `npm run test` — `vitest run`.

## Law specializations and deviations (house rules §0)

| Law | Repo-specific specialization | Approved | Revisit |
| --- | --- | --- | --- |
| L02 | Registry-driven skips: `SKIP (<Tnnn> not DONE)` reads the row's `Status` cell in `docs/TASKS.md`; `SKIP (pre-init)` while the repo has no commit (whole run `GATE: SKIP (pre-init)`, exit 2); `SKIP (not measured)` stays an allowed reason but prints nothing since 2027-01-01 — the owner set the bundle caps (L25). | owner, spec §5 (2027-01-01) | repo gets its first commit; all rows DONE |
| L04 | Failing-first tests are not required for prose/markdown or pure styling edits; new or modified required gate/security checks must prove they can fail on a seeded fixture. | owner, spec §4/§7 (2027-01-01) | — |
| L10 | Branch protection on `main`: require PR + required status check `verify`; owner bypass expected. Agent works on branches and opens PRs; never pushes `main`. | owner, spec §1 (2027-01-01) | — |
| L17 | Secret scan scope: full tracked-file content plus sensitive file names in the git index, on every gate run (local + CI). | owner, spec §5 (2027-01-01) | — |
| L25 | Bundle-size budget: caps come from the owner (2027-01-01) and live in `tools/bundle-budget.json` — fonts 110000, css 35000, js 305000, total 450000 raw bytes over `dist/`. The gate measures each group and scores `PASS`/`FAIL`; gzip is printed as information only. | owner, spec §5/§9 (2027-01-01) | owner changes a cap |

## Profile minimum exceptions (open items, spec §9)

- Linter for `src/`: none yet — adding one needs the owner's yes (L18).
- Component smoke test: jsdom is rejected by design; UI is verified in a real browser at 390x844 plus human-eye parity on `docs/ui/baseline/`; the gate only checks tokens.
- Device-or-emulator smoke (`Mobile / embedded`): manual device note with evidence in the T016 task doc; the dev machine has no Android SDK or device.
- Bundle-size budget: measured and scored against `tools/bundle-budget.json` since 2027-01-01 — closed as an open item, no longer printed as `SKIP (not measured)`.

## Skill routing

- `src/**/*.tsx`, `src/**/*.css` (React + Vite + Tailwind) -> `web-app`; visual/token work routes further to `ui-ux-pro-max-skill:ui-styling` and `design-system`.
- `AGENTS.md` and `docs/HOUSE_RULES.md` win over any skill.
