# Backlog

| ID | Task | Status | Notes/PR |
| --- | --- | --- | --- |
| T001 | Vite + React skeleton that builds; README is the data contract; package.json + one npm install -> package-lock.json; ADR 0001-0002 | DONE | PR #1 |
| T002 | tools/verify.sh + preconditions + registry shape + secret scan + gate.yml frame | DONE | PR #2 |
| T003 | Repo text in English (UI stays Vietnamese) | DONE | PR #3 |
| T004 | Vendor prototype + port 32 --md-* tokens to @theme; self-host Be Vietnam Pro; inline-hex law | DONE | PR #4 |
| T005 | Clone 4 tabs + 4 sheets from the prototype with mock data | DONE | PR #5 |
| T006 | src/store.ts — schema, keys, export format | DONE | PR #6 |
| T007 | src/notes.ts + src/pomodoro.ts + src/syncGuard.ts | DONE | PR #7 |
| T008 | src/time.ts -> templates.ts -> templateBuckets.ts | DOING | PR #8 |
| T009 | src/toastDrag.ts -> src/useToasts.ts | TODO | |
| T010 | Schedule + pomodoro screens drop mocks and read src/store.ts; owns src/usePomodoro.ts; delete the local sort in NotesPanel and import sortNotes from src/notes.ts; MOCK_LIMITS is a duplicate of store.LIMITS; use placeBlocs from src/templateBuckets.ts instead of TemplateSheet's inline day parts and reclaim the 144 B of js the mock re-exports cost; refuse a template apply that does not fit all-or-nothing and name the free places in Vietnamese; owner still owes the double-apply rule | TODO | |
| T011 | capacitor.config.ts + npx cap add android + three manifest declarations (exact alarms: USE_EXACT_ALARM, owner 2027-01-02) | TODO | |
| T012 | Alert sync by diff (alertDiff) | TODO | |
| T013 | src/notifications.ts | TODO | |
| T014 | Re-check tokens + type scale on real screens | TODO | |
| T015 | Bottom nav on real data + split App.tsx into screens | TODO | |
| T016 | Capacitor + APK; first device smoke; release signing uses the four settled secret names ANDROID_KEYSTORE_B64 / ANDROID_KEYSTORE_PASSWORD / ANDROID_KEY_ALIAS / ANDROID_KEY_PASSWORD | TODO | |
| T017 | README Licence + holder/year | TODO | |
