# T010.1 — the four patches the owner ruled before T011

The heading keeps the owner's label; the file sits under row `T010` because the gate's task-doc law only accepts
`TNNN-<slug>.md` for a row that exists in `docs/TASKS.md`, and an agent does not mint rows.

Cut from `main` at squash `01bbd6b` (the merged PR #11). This branch carries the `T010` registry flip to
`DONE` with `PR #11` in the PR cell, which is where row N's flip belongs: on row N+1's branch.

The work itself is not a task row. The owner ruled it on 2027-01-02 in the PR #11 review, in these words:
*Bắt buộc vá trước T011 … tách PR/nhánh vá nhỏ `T010.1` sau khi merge PR #11*, and explicitly kept it out of
PR #11 *để tránh phình phạm vi và phải chụp lại 22 baseline hai lần*. Four items ship here; the other four
rulings went to T014 or were closed as-is.

## The rulings and where they landed

| Item | Ruling | Landed |
| --- | --- | --- |
| #1 a row needs a window | Hard-reject `endTime > startTime` in `validateItem`, say it in Vietnamese in `ItemSheet`. | `src/store.ts:99`, `src/components/ItemSheet.tsx` (`timeErr` + the line under the two clock inputs) |
| #2 the add path needs a ceiling | Refuse the 51st hand-added row with the owner's sentence, so `slotNumber` cannot leave `0..49`. | `src/store.ts:37` (`roomForItem`), `src/App.tsx` (`openItemSheet`) |
| #3 no fake import | The `Nhập JSON` button tells the truth until the real importer exists. | `src/App.tsx` (`onMockImport`) |
| #4 notes corrupt is not silent | A notes banner that reads like the items one, archive key included behind `?dev=1`. | `src/components/NotesPanel.tsx`, `src/App.tsx` (`notesCorruptKey`) |

The ceiling is checked where the sheet is *opened*, not where it saves: a schedule with no place left has no
slot to offer, and a sheet that opens only to refuse would make the reader type a whole row first. Editing an
existing row never adds one, so it stays reachable at the 50th row.

## What landed

| File | Change | What for |
| --- | --- | --- |
| `src/store.ts` | +12 | `roomForItem(count)`, the `toMin(endTime) <= toMin(startTime)` refusal, the `toMin` import |
| `src/store.test.ts` | +28, 2 describes / 3 tests | the span law, the ceiling boundary, `lowestFree` staying inside the contract |
| `src/notes.test.ts` | +15, 1 test | a write after a corrupt read leaves the archive alone |
| `src/App.tsx` | +15 −2 | the ceiling on the add path, the honest import toast, `notesCorruptKey` state and its prop |
| `src/components/ItemSheet.tsx` | +16 −2 | `timeErr`, the refusal message, each error line answering for its own field |
| `src/components/NotesPanel.tsx` | +20 −1 | the corrupt banner, `corruptKey` and `dev` props |
| `docs/TASKS.md` | 1 cell | `T010` `DOING` → `DONE`, PR cell `PR #11` |
| `docs/tasks/T010-real-data.md` | +32 −2 | the owner's eight dispositions, the two missing mutation rows |

## Failing-first

Three tests written red first, then the implementation, then both new laws mutated on the landed file.

| Suite | Red, measured | Mutation on the landed file | Result |
| --- | --- | --- | --- |
| `store.test.ts` (span) | `AssertionError: expected { id: 'it-1', slotNumber: 1, …(9) } to be null` | `<=` → `<` in the window check | 1 failed / 29 passed (30) |
| `store.test.ts` (ceiling) | `TypeError: roomForItem is not a function` × 2 | `count < MAX_ITEMS` → `count <= MAX_ITEMS` | 1 failed / 29 passed, `expected true to be false` |
| `store.test.ts` (green after) | — | file restored from a scratch copy held outside the tree | 30 passed, md5 `fc9e4543…` identical to the pre-mutation file |
| `notes.test.ts` (write-after-corrupt) | **green seed** — it passed the moment it was written | not applicable | it locks a law that already held: nothing in the app deletes a key, so the archive survives |

The green seed is recorded as a finding, not dropped: `writeNotes` already kept the archive because no write
path in `src/` calls `removeItem`. The test is the fence around that accident, and it is the on-screen proof
the owner asked for in review point 3, which the browser pass below repeats on a real device state.

## Browser pass, 390×844

Against the production bundle served from a scratch directory on `:4174`, so the owner's `:4173` preview stayed
untouched. `#root` pinned to `[0,0,390,844]` by the injected `<style id="cap">`, `?dev=1` on.

| Behaviour | Fixture | Measured |
| --- | --- | --- |
| #2 ceiling | 50 legal rows, `slotNumber` 0–49 | FAB click → `.sheet-backdrop.open` count **0**, toast `Đã đạt giới hạn 50/50 mục lịch. Hãy xoá bớt trước khi thêm mới.` |
| #2 positive control | 3 rows | FAB click → sheet opens (`open` count 1), so the guard does not over-refuse |
| #1 empty window | title filled, 09:00 → 09:00 | `Giờ kết thúc phải sau giờ bắt đầu.` shown, stored rows still 3 |
| #1 midnight crossing | 22:00 → 06:00 | same line, stored rows still 3 |
| #1 positive control | 22:00 → 23:00 | saved as `slotNumber 3`, 4 rows on disk |
| #3 honest import | Settings tab | toast `Chức năng nhập JSON chưa hoàn tất, dữ liệu trên máy không đổi.` and the storage keys unchanged |
| #4 notes corrupt | `tempinum:v1:notes` holding a bare object | banner `Dữ liệu ghi chú có phần bị hỏng`, dev line `khoá: tempinum:v1:notes:corrupt:1798874501823`, that key present on disk |
| #4 repair | add one note after the corrupt read | archive key **still present**, live key rewritten with the one new note, banner cleared |

### A defect the pass found, and its fix

With a title error already on screen, filling the title and saving a bad time showed **both** lines: the old
code cleared the three error states only on the success path, so a field the reader had fixed kept accusing
them. That contradicts what #1 was for — the sheet is supposed to say why the save was refused. Each check now
clears its own line as it passes (`src/components/ItemSheet.tsx`). Re-measured: after a refused empty title,
fixing the title and saving 08:00 → 08:00 shows only `Giờ kết thúc phải sau giờ bắt đầu.`, and nothing is
written. No test covers this: `ItemSheet` is a component, and jsdom is rejected by design, so the evidence is
the browser read above and it is recorded as browser-only.

### Did any baseline frame move?

Six of the 22 frames re-shot against the same device state the T010 set used — `localStorage.clear()`, reload,
8 seed rows, notes and pomodoro absent, `?dev=1`, dark re-picked through `Cài đặt → Tối` for the dark pair —
then cropped to 390×844 and diffed with `magick compare -metric AE`.

| Frame | Whole frame (px) | Below the 32 px status bar (px) |
| --- | --- | --- |
| `schedule-light` | 38.9 | 0 |
| `notes-light` | 45.5 | 0 |
| `settings-light` | 45.5 | 0 |
| `item-sheet-light` | 35.1 | 0 |
| `schedule-dark` | 48.4 | 0.003 |
| `notes-dark` | 58.3 | 0 |

Every difference sits in the status-bar clock, which reads 14:2x now against 13:45–13:49 when the set was
captured. The bodies are pixel-identical, which is what lets the other 16 frames stay unre-shot: the new markup
is conditional on states none of them hold (a refused time, a corrupt read, a 50-row schedule), and the css
artifact is byte-for-byte the same file — `index-CF20Hx4j.css`, 34,211 B, unchanged hash from the T010 build.

The first capture attempts failed with `NATIVE_BROWSER_VIEWPORT_UNAVAILABLE (visible=false)`; the in-app Browser
surface came back on a later attempt, and only then were the six frames taken.

## Bundle, measured

| | T010 | T010.1 | delta |
| --- | --- | --- | --- |
| fonts | 101,528 | 101,528 | 0 |
| css | 34,211 | 34,211 | **0** |
| js | 281,885 | 283,062 | +1,177 |
| total raw | 422,433 | 423,610 | +1,177 |
| cap | 450,000 | 450,000 | headroom 26,390 |

Two error lines and a banner cost nothing in css because every class they use was already emitted by the items
banner and the title/day errors. The js rise is the two new guards, the notes corrupt state and the banner.

## Gate

`bash tools/verify.sh` on this tree: `GATE: PASS (10 pass, 0 skip)`, exit 0 — `typecheck` clean, `196 tests /
11 files` (T010 recorded 192; the four new ones are the three ceiling/span laws and the notes archive fence),
secret scan over 98 tracked files, token law with the prototype pin intact, offline assets clear, and the gate
wrote nothing.

## Not measured

- **The 16 frames left unre-shot.** The claim rests on the six diffs and the unchanged css hash, not on all 22.
- **`ItemSheet` error rendering under test.** No component test exists and jsdom is rejected by design.
- **Android.** Nothing here touches `android/`; the alarm ceiling and the id band stay T011–T013 claims.
- **The real JSON importer.** Only the honest sentence shipped; the picker, the schema check and the
  confirm-before-overwrite are a separate registry row, which is not minted here because the gate pins the
  registry at 17 rows and an agent does not renumber the owner's backlog.

## Still owed to the owner

1. **`docs/SPEC.md` §6 still says `groupColorFor`** where the code ships `groupSlotFor` (ruling #7: *Sửa
   `docs/SPEC.md` §6 theo code — đi kèm commit đóng T010 hoặc đầu T011*). Deliberately not guessed into this
   branch: it is a spec edit, and the row it belongs to is closed. Say the word and it rides along here or at
   the head of T011.
2. **A registry row for the real importer** (ruling #3: *mở một row riêng sau T014*). Needs the owner, because
   adding a row moves the gate's pinned row count.
3. **`README.md:7`** still describes a status the registry has moved past.

## Rollback

`git revert` of this branch's squash commit deletes one file — `docs/tasks/T010-patch-package.md`, this one — and
restores `src/store.ts`, `src/store.test.ts`,
`src/notes.test.ts`, `src/App.tsx`, `src/components/ItemSheet.tsx`, `src/components/NotesPanel.tsx`,
`docs/TASKS.md` (the `T010` cell returns to `DOING` with `PR #11` still written there) and the two added
ledger rows in `docs/tasks/T010-real-data.md`. After the revert `validateItem` accepts an empty or backwards
window again, the hand-add path has no ceiling, the import button lies, and a corrupt notes read is silent.
