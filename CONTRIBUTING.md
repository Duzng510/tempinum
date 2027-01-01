# Contributing

Solo project; the process still holds for every change.

1. Read `docs/SPEC.md` (product + engineering spec) and `docs/HOUSE_RULES.md` (process law) first.
2. The current work is the first row in `docs/TASKS.md` that is not `DONE`. Do not open a branch for a row before every row it depends on is `DONE`.
3. Branch: `<type>/tNNN-<slug>` — `feat|fix|docs|chore|test|perf|refactor|ci|art`. Never push `main`.
4. Commits: `<type>(<scope>): imperative summary` — no trailing period, no `wip`. No `Co-Authored-By` or other AI-attribution trailers.
5. Run `bash tools/verify.sh` locally, push the branch, open a PR, and let CI show the same verdict on the PR.
6. PR body: `## What changed` / `## Yellow-light choices made` / `## Risk / rollback / new deps` / `## Verified`.
