# tempinum — weekly schedule + Pomodoro offline on Android

**Edition:** `vibe` (`HOUSE_RULES_VIBE.md` v1.12) · **Profile:** `Mobile / embedded` (`android/`, `capacitor.config.ts`) + `UI app (web / desktop)` — the web part (`src/`, `index.html`, `vite.config.ts`) · **Host / OS / Shell:** GitHub (**public**), Linux CI, POSIX sh/bash · **Merge method:** squash · **Check command:** `bash tools/verify.sh` · **Language:** tracked files + commit/PR/gate output in English, UI + reports to the owner in Vietnamese (§0) · **Commit attribution:** `Co-Authored-By` and every other AI-credit trailer are **banned**

The **technical** spec of the project: product, stack, structure, data contract, gate, roadmap. Shared process law does not live here — it lives in `docs/HOUSE_RULES.md` (§4). Read this whole file before creating any file.

## §0 What the product is

A **weekly repeating schedule + Pomodoro app that runs offline on Android**. The schedule must be able to alert **even when the app is closed** → alerts are fired by Android through `@capacitor/local-notifications`; the app does not watch the clock.

**One user, local only.** Data lives in the device's `localStorage`; the only way out is a JSON file (§6). **No login, no account, no cloud** — the Supabase lane was dropped from the project on 2026-12-31, so the repo has no `@supabase/supabase-js`, no `supabase/`, no `VITE_SUPABASE_*` variable.

The body of the project is the **data contract (§6)**, not the UI. The local build is usable every day and stands on its own.

**Language.** UI: **Vietnamese-only**. Every other piece of text in the repo (comments, docs, CI, commits, gate output): **English**. Reports to the owner: **Vietnamese**.

**Comment budget (L21).** Row numbers (`TNNN`), `§` numbers and `not measured` status live in `docs/TASKS.md` and the task docs — they do **not** appear in comments. A comment that cannot cite the document it duplicates is worthless, and documents change their line counts every day.

## §1 Getting started — folder state

**Bootstrap — the agent runs this once while the repo is not yet bootstrapped; the seed prompt (§9) records the owner's explicit named yes for exactly this block** (`git init` · create a **public** repo on GitHub · `--allow-empty` seed commit + push `main` · attempt to enable branch protection). Run in this order:

1. The owner's only job: create the repo folder and copy this file to `docs/SPEC.md`. From step 2 on it is the agent.
2. `git init -b main`.
3. `git commit --allow-empty -m "chore(repo): seed"` → create the **public** repo on GitHub (`gh repo create --public --source . --remote origin`) → `git push -u origin main` → attempt branch protection on `main` via `gh api`: require a PR + require status check `verify` — the free plan allows this because the repo is public, and that is the forge-side wall for L10; `gh api` errors or the `verify` check has never run → **stop all pushes** and print the checklist for the owner to tick themselves: Settings → Branches → rule for `main`: require a PR + require status check `verify`; only continue once protection is on (L10). The seed commit is the repo's first commit — pushing straight to `main` exactly once is L10's bootstrap exception (seed prompt §9 is the explicit named yes; the exception is written into `HOUSE_RULES_VIBE.md` v1.12, L10). Vibe has no landing job — the `DONE` flip is the owner's on `main` after merge (§4, §6).
4. `npm install` **once** → `package-lock.json` comes to life — what does **not** run at this step: `package.json` is a T001 deliverable, so `npm install` runs immediately after T001 builds it (yes in seed prompt §9), and `package-lock.json` is committed in the T001 PR. This is the single "yes" for the dependency set in §2; L18 only requires the lockfile to be committed — the "yes" here is a repo convention stricter than L18 (dependencies normally need only a line in the PR body) — the lockfile lands in T001, neither as a bootstrap step nor as its own row.
5. **Android toolchain (only needed when `T011`/`T016` arrive):** Android SDK + **JDK 21** per §2 — the agent **only checks whether they exist**; missing → **stop and print the exact install command for the owner to run** (the agent never uses `sudo`, and bootstrap rights do not carry into a later task). The dev machine currently has **no** SDK, `adb`, `sdkmanager` or `gradle`, and its JDK is **27** — so `assembleDebug` and device smoke **run on CI or on another machine**, not here. If the SDK is absent, say so plainly, **do not change a version pin to make a command run** (§2), and do not treat the missing step as a PASS.

**Bootstrap signals the agent recognizes:** `git rev-parse HEAD` prints a sha · `origin/main` resolves. Missing steps 2–3 → the gate prints `SKIP (pre-init)` for every check that needs a sha and the run's verdict is `GATE: SKIP (pre-init)` exit `2`, which means the repo is not bootstrapped: the agent runs the block above once, then runs the gate again. `package-lock.json` + `node_modules/` are **not** bootstrap signals — they are born in T001 (§1 step 4). Any bootstrap step that cannot run (no `gh`/git auth, no network, no permission) → **stop, report the exact step and the real output**; do not improvise a different route.

| Observed in the folder                        | First action                                                          |
| -------------------------------------------- | --------------------------------------------------------------------- |
| folder empty, or only this file               | run the Bootstrap block above once, then return to this table — no code before bootstrap is finished |
| `docs/TASKS.md` exists                        | read the registry, take the earliest row that is not `DONE` — that row is the current task |
| `tools/verify.sh` exists                      | run the gate **before believing any claim** in the registry or the docs |
| gate prints `GATE: FAIL` / `GATE: SKIP (pre-init)` | close what is red first, report to the owner — do not take a new task · `SKIP (pre-init)` = repo not bootstrapped → run the Bootstrap block above once · read every `SKIP (<reason>)` line printed: a step that should have run but was skipped is a defect — do not read it as green |
| a new security check/hard gate has never gone red on a mutant | that is not a gate yet — seed the fault into a fixture, re-run, watch it go red (L04, §5); prose/markdown is exempt (vibe §3) |

**Row order is the ID, no other tier exists.** The registry is read top to bottom and the first row that is not `DONE` is the current task; a row's ID is always larger than the ID of every row it depends on, so following the numbers is following the dependencies — the two are no longer allowed to disagree. A row may only open a branch once every row it depends on is `DONE`; if you find you need an artifact from a later row, **move that row forward and renumber so the sequence stays contiguous** (a repo convention, not a house law: vibe §3 drops L23/L22, so IDs are not immutable and there is no owner-stop gate anymore — the agent edits the table itself, renumbers contiguously, splits a row when it looks too large), never skip numbers, never "do this one first and come back later". ID markers for quick orientation: `T001–T003` platform + gate, `T004–T010` UI then core, `T011–T013` notifications, `T014–T015` acceptance, `T016–T017` packaging. Taking `T014` while `T013` is still open is a process error, not speed.

No `.git` is a **valid state** until Bootstrap has run (owner copies the spec → agent runs the block above once). The gate prints `SKIP (pre-init)` for every check needing a sha — not FAIL, not PASS — verdict `GATE: SKIP (pre-init)` exit `2`, then continue.

## §2 Stack and pins

| Package                                             | Version    |
| --------------------------------------------------- | ---------- |
| vite                                                | `^8.4.4`   |
| react / react-dom                                   | `^19.3.1`  |
| typescript                                          | `^7.1.2`   |
| tailwindcss + `@tailwindcss/vite`                   | `^4.3.5`   |
| vitest                                              | `^5.1.2`   |
| @capacitor/core, @capacitor/android, @capacitor/cli | `^9.2.0`   |
| @capacitor/local-notifications                      | `^9.0.1`   |
| @vitejs/plugin-react                                | `^6.3.1`   |

`"private": true`, `"type": "module"`. Node **22.12+** (vitest's engine floor; CI runs 24). Tests need `npm ci`, **not** `npm ci --omit=dev`. The APK needs the Android SDK + **JDK 21**, pinned through `JAVA_VERSION` in the workflow.

The pins are **numbers copied from another build**. Before locking: verify each version really exists (`npm view <pkg> <version>`). If a version does not resolve, report to the owner — **do not change the numbers yourself to make them match**.

**TS 7 is a deliberate choice:** it has neither a compiler API nor `tsserver`. This repo owes nothing to any other repo — do not "synchronize" versions across projects.

**Test env: `environment: "node"`.** jsdom is **rejected**, it must not be added. Reason: the real logic is pure (store, time, templates, toast thresholds, alert diff) — it runs in node, no DOM. UI rendering is inspected in a real browser.

**Import file extensions are a decision, not a style.** With `allowImportingTsExtensions` on, **every** relative import must carry `.ts`; with it off, a single stray `.ts` explodes with `TS5097`. Pick one pole in the first commit, write it into `tsconfig.json` + `AGENTS.md`, and let `npm run typecheck` hold it. The safe lane: **never run a `.ts` file through `node`** — helper scripts in `tools/` are `.mjs`.

## §3 Directory layout + module map

```
AGENTS.md  README.md  CONTRIBUTING.md  LICENSE  SECURITY.md  .editorconfig
docs/TASKS.md  docs/HOUSE_RULES.md  docs/adr/ (from **T001**: ADR 0001–0002)
docs/tasks/TNNN-<slug>.md (optional — lands with the first real task doc; there is no _TEMPLATE.md)
docs/ui/prototype.html (from **T004**)  docs/ui/baseline/ (from **T005**, where Manual AC screenshots land — see §7)
index.html  vite.config.ts  tsconfig.json  package.json  package-lock.json
src/  src/components/  tools/verify.sh
public/fonts/             (from **T004** — self-hosted Be Vietnam Pro subsets + OFL.txt; a new top-level directory is a `RED` ask under house rules L103, owner yes recorded 2027-01-01)
capacitor.config.ts  android/            (from T011 — see §7)
.github/workflows/gate.yml  .github/workflows/build-apk.yml
```

**Minimum 2 ADRs (`docs/adr/`, L20 — hard-to-reverse decisions):** `0001` stack + TS 7 pins, including the `allowImportingTsExtensions` choice (§2) · `0002` local datastore: `localStorage` + JSON export `version: 4`, no cloud/account (Supabase lane dropped 2026-12-31, §0, §6).

**The flat layout is the contract.** `src/` and `src/components/` are the only two folders until a different decision is recorded in a task doc. No `src/lib`, no `src/hooks`: mkdir'ing those two and leaving them empty violates the no-empty-folder law, and a flat layout file suddenly having two possible homes loses its findability.

**File owners — a closed list; a file the gate reads with no owning row goes to the owner before code.** `index.html` · `vite.config.ts` · `tsconfig.json` · `src/main.tsx` · `src/App.tsx` · `src/types.ts` · `src/vite-env.d.ts` · `src/index.css` (first skeleton version) → **T001** · `tools/verify.sh` → T002 · `docs/ui/prototype.html` · `src/index.css` (all `@theme` tokens) · `src/components/**` → **T004 + T005** (UI is built before core) · `src/mock.ts` (the screen mock, deleted by **T010**) → **T005** · `src/store.ts` → T006 · `src/testLocalStorage.ts` → **T006** (needed by the very first test, do not leave it to the two acceptance rows) · `src/notes.ts` · `src/pomodoro.ts` · `src/syncGuard.ts` → T007 · `src/time.ts` · `src/templates.ts` · `src/templateBuckets.ts` → T008 · `src/toastDrag.ts` · `src/useToasts.ts` → T009 · `src/usePomodoro.ts` → **T010** (the row that owns the pomodoro screen, named by the owner 2027-01-02 — the file was orphaned: §3 listed it, no row did) · `src/alertDiff.ts` · `src/notifications.ts` → T012/T013 · `capacitor.config.ts` · `android/` → **T011** · `src/theme.ts` · `src/appearance.ts` → T014 · workflow → T002 frames it, the owner lands the real version.

`src/`: `App.tsx`, `main.tsx`, `mock.ts` (T005 only — gone at T010), `store.ts`, `notes.ts`, `pomodoro.ts`, `usePomodoro.ts`, `alertDiff.ts`, `notifications.ts`, `syncGuard.ts`, `templates.ts`, `templateBuckets.ts`, `toastDrag.ts`, `useToasts.ts`, `theme.ts`, `appearance.ts`, `time.ts`, `types.ts`, `index.css`, `vite-env.d.ts`.
`src/components/`: `DayTabs`, `GroupChips`, `ItemRow`, `ItemSheet`, `NotesPanel`, `NowCard`, `PomodoroPanel`, `SettingsPanel`, `TemplateSheet`, `ToastStack`, `icons` — eleven files, no account file.

**Test files `src/*.test.ts` sit next to the module under test.** Storage fake: `src/testLocalStorage.ts`.

**Tests that must exist (measured by `npm run test`):** corrupt ≠ empty + archive key · migration v1→v2 keeps `slotNumber` · the id formula and the two reserved ids · `dayRangeLabel` + the `[start, end)` bucket boundary · apply template appends, old rows keep their number · the toast swipe threshold is a named constant · alert diff (no cancel-then-schedule) · syncGuard: a stale sync must not write. UI has no env test — inspect in a browser at the 390×844 viewport; parity with the prototype is a **human-eye** acceptance against the `docs/ui/baseline/` screenshots, the gate only scores tokens.

**Every form must be `noValidate`.** The browser answers a bad input in **English** before the app's Vietnamese hint can appear, and no text-scanning law sees that.

**No test-count floor in this section** (L25): any test number (`N tests`, `M files`) may only be written when counted from this repo's real output, with the measurement date. Before T003 no test file exists — copying numbers from a plan or from another repo into the spec is invention. The `UI app (web / desktop)` profile also asks, at minimum, for lint (if compatible) and a component smoke test; this repo has neither (jsdom is rejected on purpose, §2) → **an open item in §9 awaiting the owner's yes** (add a step to the gate or record the skip reason in `AGENTS.md`), not a line left hanging forever.

`capacitor.config.ts` — exactly three fields, no plugin config: `{ appId: "com.duzng.tempinum", appName: "Tempinum", webDir: "dist" }`. Notification channel: `tempinum-alerts`.

**One fact, one home** (L08): storage keys + schema + export format → `README.md` and `src/store.ts`/`notes.ts`/`pomodoro.ts`; the two sample timetables → `src/templates.ts`; day-part buckets → `src/templateBuckets.ts`; swipe thresholds → `src/toastDrag.ts`; group colour + theme → `src/theme.ts`, `src/appearance.ts`; task state → `docs/TASKS.md`; what the gate runs → `tools/verify.sh`; the reason behind a hard-to-reverse decision (stack, datastore, public API — L20) → an ADR in `docs/adr/`; every other decision → the task doc, **never** a comment in the file that carries the fact. Visual tokens live in `src/index.css`, ported under their original prototype variable names (T004), **never inline**.

## §4 Process

The seven-line shape block in `AGENTS.md` (Edition · Profile · Host / OS / Shell · Merge method · Check command · Language · Commit attribution), the `<type>/tNNN-<slug>` branch (lowercase `t` per the house rules), commit messages, the registry and how a row closes, task docs (optional — vibe only demands them for multi-step work), the gate reporting only (`PASS` / `FAIL` / `SKIP (reason)`), exit code is not the verdict, red before green, clean clone, comments, secrets, dependencies, rollback, the repo front page, the four-section PR summary, docs-English/UI-Vietnamese language: all of it lives in `docs/HOUSE_RULES.md` (the original `notes/HOUSE_RULES_VIBE.md` v1.12, laws L02–L21 + L24-lite + L25; L01, L22 and L23 are waived so the note does not cite them), copied verbatim into the repo in the T001 skeleton (§7) and never edited on the repo side (L08, L24-lite); `AGENTS.md` declares `Edition: vibe` plus the exact version copied. The note still cites a few laws outside the minimum gate set (L08, L18, L21) — apply them in full like every other vibe law, they are not exceptions.

Three places where the repo specializes a general law (each copied into `AGENTS.md` with every field the house demands):

- **The gate has registry-driven skip states** `SKIP (<Tnnn> not DONE)` and `SKIP (pre-init)`: a step belonging to an unclosed row, and any check needing a SHA before Bootstrap's seed commit — neither counts as an error, and the pre-init run carries its own verdict `GATE: SKIP (pre-init)` exit `2` (§5), so L02 is not violated; clean clone (L06) can only be demanded after Bootstrap §1. `SKIP (<Tnnn> not DONE)` reads the `Status` cell of the row whose ID the gate step carries (§1, §5). Exactly vibe §3's three states: `PASS` / `FAIL` / `SKIP (reason)` — no intermediate tier.
- **Closing a row** per vibe §6: while the PR is open the row stays `DOING` + `PR #N` in `Notes/PR`; after merge the **owner** flips `DONE` on `main` (directly or rolled into the next PR) with `PR #N` — the agent never pushes `main` (L10; the single exception is Bootstrap §1's one-time seed commit) and **no gate enforces** the flip; no CI job reads the forge API (vibe §3). The registry step in §5 therefore only scores the shape locally: four columns `ID`, `Task`, `Status`, `Notes/PR`, `Status` inside the four-state set, a `DONE` row carrying `PR #N` (or `@ <sha>` when the work had no PR) in `Notes/PR` — it claims nothing about `main`. Committing straight to `main` is only for work that has no PR, and the agent still stops at the PR (L10). Real evidence — commands run, output captured — goes in the task doc for multi-step work.
- **The `UI app (web / desktop)` profile lacks component/e2e coverage on the web side because jsdom is rejected on purpose (§2)** — that minimum becomes an **open item** in §9 awaiting the owner's yes, or the skip reason is written into `AGENTS.md` outright; silence is not a skip. The `Mobile / embedded` profile is accepted through the manual device note in task doc T016 (§7).

Vibe drops the stage, so L20 (ADR) applies in full from day one: `docs/adr/0001`–`0002` land in the T001 skeleton (§3, §7) — there is no "pending effect" state anymore.

## §5 Gate and laws

```sh
bash tools/verify.sh     # the only verdict — reports, never modifies the tree
```

**Sequence:** preconditions (`node`/`npm`/lockfile/`node_modules` — missing is **FAIL, never a skip**) → registry shape: the table is exactly four columns `ID`, `Task`, `Status`, `Notes/PR`, no column drift, `Status` inside `{TODO, DOING, DONE, DROPPED}`, a `DONE` row carrying `PR #N` (or `@ <sha>` when there was no PR) in `Notes/PR`; files in `docs/tasks/` must be named `TNNN-<slug>.md` and have a `TNNN` row — task docs are **optional** under vibe §3; "has PR #N been merged into `main`" is **not** part of the local check: vibe §6 — the `DONE` flip is the **owner's** on `main` after merge, the gate does not enforce it and no job reads the forge API (vibe §3) → `tsc --noEmit` → `vitest run` → **secret / machine-path scan**: scan **both** — secret·key·machine-path patterns in the **content** of every tracked file, **and** the sensitive names `android/local.properties` · `*.jks` · `*.keystore` appearing in the git index — switched on from **T002** together with the workflow frame (L15/L17; the repo signs an APK so a keystore is a real risk, content-only scanning would miss exactly the easiest leak) → token law (switched on from **T004**, see below) → `vite build` → bundle sizes → the self-check that the gate wrote nothing to the tree.

**Verdict contract:** one summary line at the end, printed after the steps; the literal is exact to the character.

| Condition | Literal on stdout | Exit |
|---|---|---|
| no `FAIL` (the rest are `PASS` or `SKIP (reason)`) | `GATE: PASS (<a> pass, <s> skip)` | `0` |
| ≥1 `FAIL` | `GATE: FAIL (<N> check(s) failed, <a> pass, <s> skip)` | `1` |
| the repo has no commit yet | a SHA-needing check prints `SKIP (pre-init)`; nothing really ran → `GATE: SKIP (pre-init)`: with nothing on disk the gate must not hand out a green code (L02) | `2` |

Every check has exactly **three states**: `PASS`, `FAIL`, `SKIP (<reason>)` (vibe §3). `<a>` = checks that really passed, `<s>` = checks skipped; `SKIP` is **not** added to `<N>`. **`FAIL` wins**: a run with both FAIL and SKIP → `GATE: FAIL` exit 1, and the other checks still print their state. The summary line must carry `<a> pass, <s> skip`; `GATE: SKIP (pre-init)` prints only when nothing could be scored — with no commit the gate measured nothing, and printing PASS would be self-deception (L02). There is no intermediate status tier (INCOMPLETE / UNVERIFIED / UNPROVEN / PENDING / DELEGATED / CLOSE-PENDING are all dropped per vibe §3) — anything that is not PASS is a FAIL with a reason, or a SKIP whose reason is in the closed list.

| State | When |
|---|---|
| `FAIL` | a precondition is missing or broken — **a broken precondition is a failure**; an artifact of a `DONE` row is absent |
| `PASS` | the check really ran and is correct; a security check/hard gate may only PASS after it was shown to go red on a seeded fixture (L04, below) |
| `SKIP (<Tnnn> not DONE)` | the gate step belongs to a registry row that is not `DONE` — read that row's `Status` cell in `docs/TASKS.md` |
| `SKIP (<reason>)` | **only** a runner fact with a line in the closed list below: `SKIP (pre-init)` · `SKIP (not measured)` |

**Valid `SKIP` reasons — a closed list; outside the three names below, a missing artifact/tool is a `FAIL` naming what is absent:**

| `SKIP` reason | When |
|---|---|
| `SKIP (<Tnnn> not DONE)` | as above — read from the `Status` cell, it is not a runner fact |
| `SKIP (pre-init)` | the repo has no commit — every SHA-needing check measured nothing, verdict `GATE: SKIP (pre-init)` exit `2` |
| `SKIP (not measured)` | a reference number that has not been measured (L25): the gate prints the measurement but never scores a threshold that does not exist; once measured the check becomes `PASS`/`FAIL`. Since **2027-01-01** no step prints it — `bundle sizes` has caps in `tools/bundle-budget.json` and scores for real |

**The script's real exit codes: measured 2027-01-01 (T002)** — run for real, reading both stdout and `$?` through redirection rather than a pipe: `GATE: PASS` → `0`, `GATE: FAIL` → `1`, `GATE: SKIP (pre-init)` → `2`, exactly as the table above.

**Registry-driven SKIP source — the settled rule:** the gate **never infers a skip from a file's existence**. Each step carries the ID of the row that owns it and reads that row's `Status` cell in `docs/TASKS.md`: not `DONE` → `SKIP (<Tnnn> not DONE)`; `DONE` → the step must measure for real. An artifact of a `DONE` row that is absent → **FAIL**; a `DONE` row whose step still prints `SKIP (<Tnnn> not DONE)` → **FAIL**. A step with no owning row in the registry is a gate defect → `GATE: FAIL` exit `1` (orphan deliverable) — report to the owner, never hush it. A step that infers its skip from "this file is missing, so the row must not be due yet" **turns green by itself whenever the file is deleted by mistake**.

**Three profile minimums still have no scoring step — each is an open item in §9 awaiting the owner's yes, not a line left hanging forever; the gate does not print them as PASS and there is no `GAP` line to delete:** a linter for `src/` (the `UI app (web / desktop)` profile wants lint if compatible — adding a linter needs the owner's "yes", L18) · a component smoke test (jsdom is rejected on purpose, §2 — real browser + human eye in §6, the skip reason written into `AGENTS.md`) · a device-or-emulator smoke (the `Mobile / embedded` profile accepts a manual device note with evidence in task doc T016). The general law demands *either* a check *or* a skip reason recorded in `AGENTS.md` for every minimum; silence is not a skip.

**Bundle size law:** the build prints each chunk's size so a human can compare; the gate additionally measures **raw bytes per file group inside `dist/`** and scores them against the caps in `tools/bundle-budget.json` — **set by the owner 2027-01-01 (PR #2)**: fonts ≤110000 · css ≤35000 · js ≤305000 · total ≤450000 (grouped by extension; `total` counts every file, so `index.html` and images sit in `total` only). Exceeding a cap is `FAIL`; a missing `tools/bundle-budget.json` or a missing `dist/` while T001 is `DONE` is also a `FAIL` naming what is absent, not a skip (L25 has an owner-supplied threshold, so this step has no `not measured` lane left). gzip is measured every run for printing — **information only, it never turns the gate red**. Changing a cap is the owner's call: `tools/bundle-budget.json` is something the gate reads to reach a verdict, so it sits inside the L24-lite set.

**Token-parity law (T004):** the gate goes red when `src/` uses a `--*` variable that is not in the `@theme` block of `src/index.css`, or when a `.tsx` file contains an inline hex. `docs/ui/prototype.html` is a **static reference pinned by sha256**, not a runtime asset — the pin lives in `docs/ui/prototype.sha256` and the same `token law` step re-hashes the file, so a drifted reference is a `FAIL` naming both digests. Two measured consequences of writing the ladder: Tailwind v4 drops theme variables no literal utility references, so the block is `@theme static` (without it the ladder never reaches `:root` and surfaces render transparent), and automatic content detection walks the work tree, so `src/index.css` imports Tailwind with `source(none)` plus explicit `@source` roots — leaving detection on let the vendored prototype inject ~18.7 KB of dead utilities into the bundle. This law scores tokens only — it does not prove a screen *looks like* the prototype; that part is T005's **Manual AC** against the `docs/ui/baseline/` screenshots.

**Offline-asset law (T004):** the step `offline assets` reads the built `dist/**.html` and `dist/**.css` and goes red on a **loadable** off-device reference (`src=`/`href=`/`url(` with a scheme or a protocol-relative `//`). It does not grep the bundle for URL strings: bundled React carries `www.w3.org` namespace literals that are never fetched. The app is offline-first, so a font or CDN call reaching the device is a defect, not a preference.

**`npx cap sync android` is deliberately not run in the gate** — it rewrites `android/app/src/main/assets/public`, and the gate must not modify what it audits. To refresh the assets: `npm run build && npx cap sync android`.

**CI:** `gate.yml` has **one job**: `verify` runs exactly the local gate command (`bash tools/verify.sh`) and is the only required check — there is no separate landing job (vibe §3; the `DONE` flip is the owner's on `main`, §6). **`gate.yml` does not** set `on.pull_request.paths:` at top level — it carries the required check `verify`, and filtering paths means a PR touching only `docs/**` never reports and deadlocks waiting for a status that cannot exist; `paths:` is only for optional jobs such as `build-apk.yml`. `build-apk.yml` runs on every push to `main` (+ manual): `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleDebug` → artifact. A push-only build is **post-merge** and cannot block a broken commit.

## §6 Data and the local contract

`README.md` **is** the data contract: the schema + id formula can be copied out of the README without reading `src/`. Written before the code.

**Storage keys.**

| Key                                                                 | Contents                                    |
| ------------------------------------------------------------------- | ------------------------------------------- |
| `tempinum:v2:items`                                                 | the main schedule                           |
| `tempinum:v1:items`                                                 | legacy, read only to migrate                |
| `tempinum:v1:notes`                                                 | notes                                       |
| `tempinum:v1:pomodoro`                                              | pomodoro statistics                         |
| `tempinum:v1:theme`                                                 | `auto` \| `light` \| `dark`, default `auto` |
| `tempinum:v2:items:corrupt:<ts>` / `tempinum:v1:notes:corrupt:<ts>` | archive of broken bytes                     |

**Item shape:** `id`, `slotNumber` (unique — it generates the notification ID), `title` (≤120 characters), `daysOfWeek` (0 = CN … 6 = T7, Sunday-first), `startTime`, `endTime`, `remindBeforeMinutes` (0–1439), `note` (≤500), `enabled`, `colorId` (0–7, an index into a fixed 8-colour palette), `group` (free-form ≤24 characters, empty = unclassified). **The three limits are declared ONCE in `src/store.ts`**; the edit sheet reads them from there. Redeclaring them in a component breaks "one fact, one home".

**Notification ID formula:** `1000 + slotNumber * 10 + weekday`. Reserved: `999` = the test button, `950` = pomodoro. The two reserved ids **must not touch** the slot formula: `slotNumber >= 0` and `0 <= weekday <= 6` put the formula at `>= 1000`, so neither reserved id is reachable. The formula cannot self-collide as long as `0 <= weekday <= 6` and `slotNumber >= 0` → **validate at the parser input**, do not edit the arithmetic. **The ceiling is 50 rows** (owner, 2027-01-02): a schedule never holds more than `MAX_ITEMS = 50` items, and because the numbering starts at 0 the legal index range is **`0..49`** — `MAX_SLOT_NUMBER` is declared as `MAX_ITEMS - 1` in `src/store.ts`, so a reader cannot mistake the count for an index and get 51 places. A row outside `0..49` is treated like a missing `slotNumber` and reissued, so the arithmetic stays untouched. Applying both timetables is 24 rows, so 50 leaves 26 for the owner's own entries. **Alerts per day: `MAX_ALARMS_PER_DAY = 100`** (owner, 2027-01-02) — the row ceiling doubled, one row counting as its start bell plus its remind-before bell; one constant in `src/store.ts`, chosen to stay clear of Android's concurrent-alarm ceiling and re-tuned during the real-device test rather than inlined anywhere. The full-week templates ring 9–11 alarms/day (§6 Templates), comfortably inside it. **T013 must not pick its own number** and must not code a second ceiling.

**Migration v1→v2:** read `tempinum:v1:items`, fill `colorId = 0` / `group = ""`, write to the v2 key. **The v1 key is not touched** → `slotNumber` and the alert schedule stay intact.

**Corrupt ≠ empty.** Bytes the app cannot read (truncated JSON, a value that is not an array, a row that fails the schema) → report **corrupt**, not empty: whatever survived still shows, **nothing is written back**, the original bytes are copied to a `…:corrupt:<timestamp>` key. Auto-save reconnects once the user performs a deliberate action; the toast names the archive key. A key never written = an empty schedule, **still valid**.

**Export/Import JSON — `version: 4`.** A file carries two top-level metadata keys: `"app": "tempinum"` and `"version": 4`, plus the three blocks `items`, `notes`, `pomodoro`. A missing `app` makes import **refuse**, not warn softly. Opening a v1/v2/v3 file still works: no `notes` → **leave the notes on the machine alone**; `"notes": []` → **an intentional delete**. `pomodoro` is read the same way and written **absent rather than null** when there is nothing to say; `"days": {}` is a **genuinely empty** history.

**Reading is not applying.** Import restores the schedule + notes but **leaves the statistics on the machine untouched**. **A running pomodoro never travels with the file** (`endsAt` is an absolute stamp on another device) — the toast says so. `"items": []` = a backup of a cleared schedule → restore exactly that. A file of **only broken rows is refused**, because importing it is a wipe. A missing or duplicate `slotNumber` is reissued; a duplicate `id` gets a new one — import **counts how many it reissued**. **The eight sample items only load when both keys never existed** — clear everything and the app does not re-seed itself.

**Notes.** Key `tempinum:v1:notes`, shape `{ id, text, createdAt, updatedAt, pinned }`. `text` caps at 500 like an item's note. An empty note is **never stored**. `updatedAt` is never earlier than `createdAt`; both stamps are **clamped into the range a `Date` can hold** — an absurd number becomes the furthest representable date, it does not crash. Order: pinned first, then most recently edited — **in the panel, in the key and in the export file alike**. Notes are not linked to items and are not part of the migration.

**Templates.** Two built-in timetables — **Sinh viên** (Student) and **Người đi làm** (Worker) — in `src/templates.ts`, entered from Cài đặt / Báo thức → Thời gian biểu mẫu. Each: **12 blocs from 05:30 up to before midnight, repeating identically all 7 days**. Only the blocs that need a notification carry an alert (**5** on the student side, **4** on the worker side) → a full week is 9–11 alarms/day. Apply **appends**: nothing is deleted, old rows keep their `slotNumber` (and therefore their alert ID), template rows take the lowest free numbers. **An apply that does not fit is refused whole (owner, 2027-01-02):** a 12-bloc timetable is never cut to the 8 places left — the sheet says how many places remain in Vietnamese, e.g. *"Chỉ còn 8/50 chỗ trống, không đủ áp mẫu 12 mục"*, and the schedule keeps every row it already had. **Whether the same timetable pressed twice adds a second copy or is blocked is still the owner's call — recorded as open for T010**, the row that wires the button; `applyTemplate` appends today, so doubling is the behaviour a block would have to change. **No new storage key, no schema change.** **The 12 bloc times:** the pinned reference already carries all 24 of them (`prototype.html:923-949`, student 05:30→23:30, worker 05:30→23:15, 5 + 4 rows flagged for an alert — the same figures the sheet's own tab labels print), so T008 ships those times in `src/templates.ts` instead of an empty file. The prototype's own sample note asks for them to be re-confirmed (`prototype.html:918`), so **the numbers are still awaiting the owner's yes**; a change is a data edit in one file, not a redesign.

Bloc preview groups into four day parts in `src/templateBuckets.ts` (Sáng < 11:00, Trưa up to 13:59, Chiều up to 17:59, Tối after that). A bloc `[start, end)` that ends **exactly** on a boundary belongs to the **earlier** part. A bloc crossing a boundary keeps its row in the part where it **starts**, and repeats below as a `kéo dài đến` line — **preview only, no item is added**.

**Day list.** A row reserves roughly 176 text pixels for the title first. Consecutive days collapse into a span (`T2–T6`, `T6–CN`) through `dayRangeLabel` in `src/time.ts`; a bloc present on all seven days reads **Mỗi ngày**; a 0-minute reminder reads **Đúng giờ**. The group pill sits on the detail line, **not beside the title**, and **disappears while that group is the active filter**. The counting chip counts **the selected day**. Two horizontally scrolling rows fade at the edge (`edge-fade-x`) rather than cutting through a glyph.

**Group colour:** one colour everywhere it appears, `groupColorFor` hashing the label into the 8-colour palette — **deliberately independent of the row's `colorId`**. Two labels may land on the same colour: **text is the identifier, colour is only for scanning**.

**Toasts.** At most **3 cards, 6 seconds each**. A card is a real button (tap dismisses) and is swipeable: it follows the finger one-to-one, released past **1/3 of the card width** it flies off, shorter and it springs back. **Any drag over ~8px swallows the `click` the browser fires afterwards.** The countdown **freezes while the finger is on the card**, resumes with exactly the time left, **never below 600ms**. Every threshold is a **named constant in `src/toastDrag.ts`** — the file holds no DOM code. Many warnings gather into **one** card: the first three lines + `và N nữa.` Dismissing **is not undo** — nothing touches `syncNotifications`.

**Pomodoro.** Its own key `tempinum:v1:pomodoro`. A session advances on **wall clock** (`endsAt`) → the timer is correct while the app is closed, and it flips to break when reopened. Presets 15/25/50 minutes; short break 5; long break 15 after every 4 sessions; after a break back to idle. Stats count sessions + minutes by **device-local day**, keeping the **last 60 days**; from `version: 4` they travel in the export. The pomodoro alert shares **id `950`**, so only one entry can be armed: with the app open, every session ↔ break change re-arms (both session and break report their end); with the app closed only the last armed entry fires — `allowWhileIdle` is **designed** to survive Doze and **is only correct once measured on a real device**. A break that starts while the app is off **never alerts on its own**.

**Notifications on device — three manifest declarations, missing one means silent alerts:** `POST_NOTIFICATIONS` (API 33+ it is a runtime permission; without a grant the plugin returns as if it succeeded and there is no sound). Exact alarms: **`USE_EXACT_ALARM` is the one this app declares (owner, 2027-01-02, T011)** — API 33+, auto-granted, which fits an APK built by `build-apk.yml` and installed directly; there is no revocation state to check and no settings path to offer. **If the app is ever published on Google Play this becomes `SCHEDULE_EXACT_ALARM`** (API 31+, the user can revoke it — check the state before scheduling and provide a path to the settings screen), because Play scrutinizes `USE_EXACT_ALARM`. Channel `tempinum-alerts` must be created **before** scheduling (API 26+, no channel means a silent drop with no exception). **Every rejection path must be handled**: the app states clearly why an alert did not run.

**Device checklist after install** (skipping it is what produces silent alerts): App info → Pin → **Unrestricted** → grant the notification + exact-alarm permissions if the phone asks → Cài đặt / Báo thức → **Test thông báo sau 5 giây** → **Đồng bộ lại báo thức**.

## §7 Roadmap — T001–T017, one straight sequence

The only unit of organization is the row: **no phases, no other intermediate grouping**. The registry is read top to bottom and the first row that is not `DONE` is the current task. A dependent row always carries a smaller ID than the row it depends on; if a dependency ever points backwards, **renumber it into place** (a repo convention, not a house law: vibe §3 drops L23/L22, so IDs are not immutable and there is no owner-stop step anymore — the agent fixes the table itself, renumbers contiguously, splits a row it judges too large), never skip numbers, never "do T010 first and come back to T006". A row only closes when `bash tools/verify.sh` prints the right signal **and** the row's security check/hard gate was proven to go red (vibe §3 waives failing-first tests for prose/markdown); per-row docs: the registry has four columns `ID`, `Task`, `Status`, `Notes/PR` — §5 reads exactly that `Status` cell and infers nothing from files; a task doc `docs/tasks/TNNN-<slug>.md` is only for multi-step work (optional under vibe §3), ADRs `0001`–`0002` live in `docs/adr/`. `—` = no env test is possible yet, a real browser / real device must be inspected and the gap written as not measured.

**T001–T003 — platform + gate.** `AGENTS.md` (the seven-line vibe shape block + laws + routing) → `README.md` (data contract + the About text) → `docs/HOUSE_RULES.md` (**copied verbatim** from `notes/HOUSE_RULES_VIBE.md` v1.12, laws L02–L21 + L24-lite + L25; L01, L22, L23 are waived so the note does not cite them — no invented placeholder laws, no content edits on the repo side) → `CONTRIBUTING.md` → `LICENSE` (All Rights Reserved) → `SECURITY.md` → `.editorconfig` → `docs/TASKS.md` (four columns `ID`, `Task`, `Status`, `Notes/PR` — the only source of the `Status` the gate reads, §5) → `docs/adr/0001` stack + `docs/adr/0002` datastore (hard-to-reverse decisions, L20; the first ADR also lands the `docs/adr/` folder itself) → **`index.html` + `vite.config.ts` + `tsconfig.json` + `src/main.tsx` + `src/App.tsx` + `src/types.ts` + `src/vite-env.d.ts` + `src/index.css` (T001 — without these eight files there is nothing for T003's `npm run typecheck` or the gate's `vite build` step to run on)** → `tools/verify.sh` → `.gitignore` → workflow. `docs/HOUSE_RULES.md` must be declared in `AGENTS.md` with **`Edition: vibe` + the exact version copied** so a divergent copy is visible instead of silently in force. `LICENSE`/`SECURITY.md`/`.editorconfig` are here because the repo is **public** from the first commit (the licence must exist before the public commit; `SECURITY.md` is optional for a public repo; `.editorconfig` belongs to the day-one "Plus" block) — they are **not** open items; with `LICENSE` inside the skeleton, the later licence row is only the README §Licence section + holder/year. `docs/tasks/` lands with the first real task doc — optional under vibe §3, and there is no `_TEMPLATE.md`. `package.json` + `package-lock.json` are born inside T001 (§1 step 4): T001 writes `package.json` then runs `npm install` once (yes in seed prompt §9) → the lockfile exists in the same row; later rows only declare scripts and `npm ci` is routine.

```sh
mkdir -p src/components tools docs/adr .github/workflows
```

| ID   | work                                   | Closes when                                                              |
| ---- | -------------------------------------- | ---------------------------------------------------------------------- |
| T001 | a Vite + React skeleton that builds, **`README.md` is the data contract**, `package.json` + one `npm install` (yes in seed prompt §9) → `package-lock.json`, ADR 0001–0002 | `npm run build` produces `dist/`; `npm run typecheck` reports 0 errors on itself; `tsconfig` fixes one pole for import extensions (§2) in this very commit; ADR 0001–0002 exist in `docs/adr/`; the schema + id formula can be copied from the README **without reading `src/`** |
| T002 | `tools/verify.sh` + preconditions + registry shape + secret scan + the `gate.yml` frame | node/npm/lockfile/`node_modules` missing → **FAIL**; `bash tools/verify.sh` prints the §5 summary literal exactly (`GATE: PASS (<a> pass, <s> skip)` with a not-yet-due step as `SKIP (<Tnnn> not DONE)`); **and** `GATE: FAIL (<N> check(s) failed, <a> pass, <s> skip)` was personally witnessed on a seeded secret-scan fixture (L04); pre-init prints `GATE: SKIP (pre-init)` exit 2 |
| T003 | repo text into English                | `npm run typecheck` 0 errors; **the UI is still Vietnamese** — these two are easy to flip the wrong way |

**T004–T010 — UI first, spine after.** Seven IDs are seven branches and seven PRs — do not merge them. The order is **clone the interface first, then write the core while bolting it onto screens that already exist**: T004 lands the prototype + tokens, T005 builds every screen with mocks, and from T006 each core row connects straight into a screen that already renders instead of building UI at the end of the sequence. Pure logic still runs in node. **Contract §6 stays the root**: mock types are generated from the data contract, the prototype only buys the looks.

| ID   | work                                                    | Closes when                                                               |
| ---- | -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| T004 | vendor the prototype + port tokens: copy the original HTML → `docs/ui/prototype.html` with its sha256, port the **32** `--md-*` variables (2 themes declared, 64 lines) into `@theme` in `src/index.css`, self-host Be Vietnam Pro, add the **inline-hex ban** law to `tools/verify.sh` | `npm run build` clean; the new law **FAILS** on an inline-hex fixture and then reverts; no font/CDN call leaves the device |
| T005 | clone **4 tabs** (`schedule notes pomodoro settings`) + **4 sheets** (`item note template export`) from the prototype — `tab-account` and `auth-sheet` are **not built**; wire a mock adapter carrying §6 types | every screen at 390×844 with mock data + the `MÔ PHỎNG` label; baseline screenshots committed under `docs/ui/baseline/`; parity is **Manual AC** — no machine can inspect it |
| T006 | `src/store.ts` — schema, keys, export format             | the three limits declared once; corrupt ≠ empty: **keep the archive, do not delete**        |
| T007 | `src/notes.ts` + `src/pomodoro.ts` + `src/syncGuard.ts`  | `npm run test` green; a sync overtaken while waiting **must not be written**          |
| T008 | `src/time.ts` → `templates.ts` → `templateBuckets.ts`    | `dayRangeLabel` + the `[start, end)` bucket correct; apply **appends**               |
| T009 | `src/toastDrag.ts` → `src/useToasts.ts`                  | thresholds are named constants; the drag file holds no DOM; a drag over 8px swallows `click` |
| T010 | the schedule + pomodoro screens **drop the mocks and read `src/store.ts` for real**  | tests + build green **and** a real look in a browser at 390×844; no screen still runs on T005 data   |

**T011–T013 — notifications that are actually correct on a device.** These three rows run in exactly this order: `android/` must exist first (`T011`), then the diff (`T012`), then the arming module (`T013`).

| ID   | work                            | Closes when                                                           |
| ---- | ------------------------------- | ---------------------------------------------------------------------- |
| T011 | `capacitor.config.ts` + `npx cap add android` + the three manifest declarations of §6 | `android/` exists and **is committed**; `npx cap sync android` runs clean; the manifest has `POST_NOTIFICATIONS` + **one** of the two exact-alarm permissions |
| T012 | sync by **diff** (`alertDiff`) | one slot changed → a diff, not a per-entry cancel-then-schedule             |
| T013 | `src/notifications.ts`          | id = `1000 + slotNumber * 10 + weekday`; **999/950 reserved**         |

**Why `android/` must be T011 rather than at the end of the sequence:** `npx cap add android` used to appear in no row at all, while `cap sync android` (§5, `build-apk.yml` §5) and the three manifest declarations (§6) both assume `android/` already exists — the notifications stretch needed an artifact the roadmap only landed in the last two rows. T011 patches that, and from the moment `android/` exists it is a **committed artifact**, not a build directory.

**T011 can only land when the Android SDK + JDK 21 are on the machine** (the agent checks in §1 step 5; missing → stop and print the exact install command for the owner to run — the agent never uses `sudo`). While the dev machine lacks them the row stays `TODO`, and the Android steps print **`SKIP (T011 not DONE)`** — the correct state, not a FAIL; **do not** change a pin, **do not** derive `android/` from code. The gate knows nothing beyond the row ID: a step belongs to whichever row owns it and only switches to measuring once that row is `DONE`.

**Splitting the T011–T013 stretch so it stays measurable without a device:** the pure logic (`alertDiff`, the id formula, the two reserved ids, `slotNumber`/`weekday` validation in the parser) runs under `npm run test` in node and **is measurable right away**; the real arming on a device (channel created before scheduling, permission grant, `allowWhileIdle` through Doze) is a **manual signal**, recorded as not measured on a device until a phone is available. No row in this stretch may flip `DONE` on the first half and claim the second, and the sequence never jumps past an open row to grab a later one.

**T014–T015 — Material 3 + IA acceptance.** Tokens arrived in T004; these two rows re-check them after the real core is wired into the screens — they do not rebuild the interface.

| ID   | work                                        | Closes when                                                                                       |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| T014 | re-check tokens + type scale on real screens | 8 type roles; the tonal ladder monotonic **for both 2 themes**; the inline-hex law still PASSes; every form `noValidate` |
| T015 | the bottom nav drives **real data** + `App.tsx` split into screens      | one file per screen; the 4 tabs move between real data; count semantics correct                        |

**T016–T017 — packaging.**

| ID   | work                            | Closes when                                                                                             |
| ---- | ------------------------------- | ---------------------------------------------------------------------- |
| T016 | Capacitor + APK                 | the build produces an APK; the **first device smoke**; the `Mobile / embedded` minimum (manual device note) stays **open** until the smoke runs on a real phone |
| T017 | `README.md` §Licence + holder/year — `LICENSE` (ARR) is already in the T001 skeleton, this row does not recreate the file | `LICENSE` opens with `All Rights Reserved`; README §Licence says the same thing with the real holder + year; the two places agree |

**Milestones — markers on the ID sequence only, not another organizing tier:** M1 = through **T003** (the gate exists and bites) · M2 = through **T010** (**the prototype's interface exactly, usable every day**) · M3 = through **T013** · M4 = through **T015** · M5 = through **T017** — closing M5 does **not** mean the `Mobile / embedded` minimum is closed: that minimum (a manual device note) only shuts once the device smoke really runs and the evidence sits in T016's task doc (L03), so M5 is a marker on the sequence, not a profile verdict.

## §8 This project's own bans

The general bans (pushing `main`, force-push, merge, deleting branches/tracked files, changing the remote, `git init`, `sudo`, secrets and machine paths, a dependency without a "yes") are law in `docs/HOUSE_RULES.md` — see L10, L15, L17, L18, L19 — **except exactly the Bootstrap §1 block** (the agent runs it once; seed prompt §9 is the owner's explicit named yes for: `git init`, creating the public repo, the `--allow-empty` seed commit + push `main`, attempting branch protection; `sudo` is never in the agent's grant — a missing Android SDK/JDK 21 is printed as a command for the owner to run). This one-time seed-commit exception is recorded in `HOUSE_RULES_VIBE.md` v1.12 (L10). What follows is only what this repo additionally bans, and most of it already has its definition above so it is not restated: **jsdom** (§2) · **`npx cap sync android` inside the gate** (§5) · **editing `android/` outside the scope of the open row** (§7) · **inventing numbers, commands, exit codes, thresholds, law IDs** (L25) — not measured is written as `not measured`, a command that does not exist is `—` and then designed · **treating a mock agreeing with itself as evidence, or `GATE: PASS` as proof that alerts work on a real phone** · **`src/lib`, `src/hooks`** (§3 — `docs/adr/` has existed since the T001 skeleton, so it is no longer something to ban) · **changing a version pin so a command runs** (§1 step 5) · **deleting or rewriting a `SKIP (<reason>)` line to make a report look clean** (§5).

**`.gitignore` is declared in the skeleton commit, a closed list:** `node_modules/` · `dist/` · `android/app/build/` · `android/.gradle/` · `android/local.properties` (holds a machine path — **never** tracked) · `.env*` · `*.jks` · `*.keystore` · `tools/out/`. A missing line here is exactly how `local.properties` and a keystore end up in a public git repo.

The doc of a reversed decision **stays**: the registry points at the superseded doc, it is neither edited nor deleted.

## §9 Numbers still open

Every `unset / awaiting owner` line below is an **open item** — it stays in this table of the spec (opened **2027-01-01**), it is **not** a row in `docs/TASKS.md` (the registry has only the four columns `ID`, `Task`, `Status`, `Notes/PR` for tasks) and no gate reads this table. The one who answers is the owner, not the agent guessing for them — to drop a check, write the skip reason into the `exceptions` block of `AGENTS.md`; silence is not a skip. A line that closes by **measurement** (`not measured`) needs no owner decision — measure it and change the status in the same commit.

| Item                                              | Status                          |
| ------------------------------------------------ | ----------------------------------- |
| The `UI app (web / desktop)` profile floor — lint (if compatible) + component smoke test | **open item, awaiting the owner's yes** — §3 records it as not measured; the owner chooses: add a step to `tools/verify.sh` (a linter needs an L18 "yes") or accept the skip with its reason in `AGENTS.md`; silence is not a skip |
| Android SDK + JDK 21 on the dev machine           | **absent** — the owner installs them (the agent checked and printed the command in §1 step 5) or accepts that `assembleDebug` only runs on CI |
| Device-or-emulator smoke (`Mobile / embedded` profile: manual device note) | **open item** — closes only when the smoke really runs and the evidence is in task doc T016; the dev machine currently has no SDK/device |
| Release signing                                  | `build-apk.yml` has `assembleDebug` only — no release signing step yet. **The four secret names are settled 2027-01-02 (owner):** `ANDROID_KEYSTORE_B64` · `ANDROID_KEYSTORE_PASSWORD` · `ANDROID_KEY_ALIAS` · `ANDROID_KEY_PASSWORD`; the values and the storage path stay the owner's (T016) |
| Where the `app-debug.apk` warning is written      | "the artifact's release notes" has no home yet — decide: `README.md` §Build or the body of the artifact job |
| The real exit codes of `tools/verify.sh`          | **measured 2027-01-01 (T002)** — `GATE: PASS` → `0`, `GATE: FAIL` → `1`, `GATE: SKIP (pre-init)` → `2`, read `$?` through redirection rather than a pipe |
| A linter for `src/`                              | **absent** — the `UI app (web / desktop)` profile wants `lint` in the gate minimum; adding a linter needs the owner's "yes" (L18) — an open item, not a line left hanging forever |
| Bundle-size budget                               | **settled 2027-01-01 (owner, PR #2)** — caps in `tools/bundle-budget.json`: fonts ≤110000 · css ≤35000 · js ≤305000 · total ≤450000 raw bytes. The `bundle sizes` step scores `PASS`/`FAIL`, gzip is printed for information. First measured run: fonts 0 · css 138 · js 218456 · total 218987. After **T004** (2027-01-01): fonts 101528 · css 7800 · js 218456 · total 332593 — **fonts has 8,472 B of headroom**, so a fourth weight (+34,064 B) or any `latin-ext` subset does not fit under the cap as it stands; raising it is the owner's call (L25, `tools/bundle-budget.json`) |
| `allowWhileIdle` surviving Doze                   | **not measured on a device**            |
| Slot ceiling                              | **settled 2027-01-02 (owner): 50 rows, indices `0..49`** — `MAX_ITEMS` / `MAX_SLOT_NUMBER = MAX_ITEMS - 1` in `src/store.ts`, validated at the parser input; a row outside `0..49` is reissued like a missing one. The count and the range are one fact: writing `0..50` would be 51 places |
| Alerts per day                            | **settled 2027-01-02 (owner): 100** — `MAX_ALARMS_PER_DAY = MAX_ITEMS * 2` in `src/store.ts`, one constant, re-tuned against a real device rather than inlined; T013 codes no second ceiling |
| The times of the 12 blocs in the two templates | **shipped from the pinned reference (`prototype.html:923-949`), awaiting the owner's confirmation** — a change is a data edit in `src/templates.ts` |
| Applying a template into a full schedule | **settled 2027-01-02 (owner): all-or-nothing** — the group is never cut in half; the sheet names the free places in Vietnamese (*"Chỉ còn 8/50 chỗ trống, không đủ áp mẫu 12 mục"*). **Still open for T010:** does applying the same timetable twice append a second copy or is it blocked |
| `SCHEDULE_EXACT_ALARM` or `USE_EXACT_ALARM`       | **settled 2027-01-02 (owner): `USE_EXACT_ALARM`** (T011) — the APK is built by `build-apk.yml` and installed directly, so a runtime grant would only annoy; **switch to `SCHEDULE_EXACT_ALARM` only if the app is later published on Google Play**, which scrutinizes the permission |
| Release keystore: secret name, storage path       | **names settled 2027-01-02 (owner), values still the owner's (T016)** — four GitHub Actions secrets: `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. The keystore itself never enters the repo; `build-apk.yml` has no release signing step yet |

**The `app-debug.apk` trap:** `assembleDebug` signs with Android's shared debug keystore (alias + password are public knowledge), so anyone can build an APK with the same `appId` `com.duzng.tempinum` and the same signature. That APK **installs over** an existing debug build and keeps its data — say so plainly in the artifact's release notes. A debug build is `debuggable=true` → adb can read all of `localStorage`. **It is not a release and its signature is not an identity.**

**Seed prompt.** The owner creates the repo folder, drops this file into it as `docs/SPEC.md`, then types: `Read all of docs/SPEC.md and follow §1. I agree to running Bootstrap once: git init, create a public repo on GitHub, an --allow-empty seed commit + push main, attempt branch protection; and I agree to npm install once, right after T001 builds package.json.` — while the repo is not bootstrapped, the Bootstrap §1 block is the first thing to do; the "I agree…" sentence is the owner's explicit named yes for exactly those steps and does not extend to any other task.
