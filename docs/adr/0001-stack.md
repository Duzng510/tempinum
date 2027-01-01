# ADR 0001 — Stack and pins

- Status: accepted
- Date: 2027-01-01

## Context

tempinum is an offline Android app for a weekly schedule + Pomodoro. The web part is built with Vite + React + TypeScript and packaged for Android with Capacitor. Pins are copied from a known-good build and every version must resolve on npm before the lockfile is created.

## Decision

- Vite `^8.4.4`, React / react-dom `^19.3.1`, `@vitejs/plugin-react` `^6.3.1`.
- TypeScript `^7.1.2` — chosen deliberately: it ships no compiler API and no tsserver; this repo has no obligation to mirror another project's versions.
- Tailwind CSS + `@tailwindcss/vite` `^4.3.5` (token work starts at T004: 32 `--md-*` variables ported to `@theme` in `src/index.css`).
- Vitest `^5.1.2` with `environment: "node"`; jsdom is rejected by design — the real logic is pure (store, time, templates, toast thresholds, alert diff) and runs in node; UI is verified in a real browser at 390x844.
- Capacitor `^9.2.0` (core, android, cli) and `@capacitor/local-notifications` `^9.0.1`.
- Type-only React types: `@types/react` `^19.3.4`, `@types/react-dom` `^19.3.0` (MIT) — required for `tsc --noEmit`; not listed in the spec pin table, logged as a yellow-light choice in the T001 PR.
- `"private": true`, `"type": "module"`, Node >= 22.12 (Vitest engine floor; CI runs 24).
- Import-extension pole: `module` + `moduleResolution` set to `NodeNext` (ESM requires explicit relative-import extensions) with `allowImportingTsExtensions: true` (the extension is `.ts` / `.tsx`, never `.js`) — every relative import carries its extension; `npm run typecheck` enforces the pole. Helper scripts in `tools/` are `.mjs`; a `.ts` file is never run through `node`.

## Consequences

- `npm run typecheck` fails on an extensionless relative import (and on a stray `.ts` extension if the pole were ever flipped).
- No TypeScript compiler API/tsserver: tooling scripts must not import `typescript`.
- The Android build needs Android SDK + JDK 21 (`build-apk.yml` pins `JAVA_VERSION` in CI).
