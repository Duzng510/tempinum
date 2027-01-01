# ADR 0002 — Local datastore: localStorage + JSON export v4

- Status: accepted
- Date: 2027-01-01

## Context

tempinum is single-user and local-only: no login, no account, no cloud. The Supabase lane was dropped for this project on 2026-12-31.

## Decision

- Datastore: the browser `localStorage` (shared with the Capacitor WebView). Keys: `tempinum:v2:items`, `tempinum:v1:items` (legacy, read-only), `tempinum:v1:notes`, `tempinum:v1:pomodoro`, `tempinum:v1:theme`.
- Undecodable bytes are archived under `...:corrupt:<timestamp>`, never overwritten (corrupt is not empty).
- Migration v1 -> v2 fills `colorId = 0` / `group = ""` and leaves the v1 key untouched (so `slotNumber` and alert schedules survive).
- The only data exit is a JSON export with top-level metadata `"app": "tempinum"`, `"version": 4` and blocks `items`, `notes`, `pomodoro`. Import rejects files without `app`.
- No `@supabase/supabase-js`, no `supabase/` directory, no `VITE_SUPABASE_*` variables.

## Consequences

- Data never leaves the device except through the user's own JSON export.
- No sync between devices; backup/restore is the export/import file.
- The export format is a public contract: schema and the notification-ID formula are documented in `README.md`.
