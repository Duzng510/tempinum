# T009 — `src/toastDrag.ts`, `src/useToasts.ts`

Registry row: `T009 | src/toastDrag.ts -> src/useToasts.ts | DONE | PR #10`.
**Landing (measured 2027-01-02):** the owner squash-merged PR #10 into `main` as `ff50a80`; `main` was fetched
before this line was written, and the merge SHA lives here rather than in the registry cell, because the
registry check pins a DONE cell to `^PR #[0-9]+$` and `PR #10 @ ff50a80` would turn it red.
Acceptance (SPEC §7): *thresholds are named constants; the drag file holds no DOM; a drag over 8px
swallows `click`*. SPEC §6 "Toasts" adds the behaviour those constants carry: at most three cards of six
seconds, a card that is a real button, one-to-one finger following, a release past a third of the card
width flying off and anything short of it springing back, the countdown frozen under the finger and
resuming with exactly the time that remained — never below 600 ms — several warnings gathered onto one
card, and a dismissal that is not an undo.

## What landed

| File | Size | Role |
| --- | --- | --- |
| `src/toastDrag.ts` | 72 lines | the eight named thresholds and four pure functions: `beginDrag`, `moveDrag`, `endDrag`, `fadeOpacity`, `clampResume` |
| `src/useToasts.ts` | 129 lines | `createToastQueue` — the cap, one countdown per card, hold/release — plus the `useToasts` hook over `useSyncExternalStore` |
| `src/toastDrag.test.ts` | 21 tests | every threshold pinned to the reference number, both boundaries, the unmeasurable-card cases, and the no-DOM law read off the file's own text |
| `src/useToasts.test.ts` | 20 tests | the queue scored against a hand-driven clock: cap, per-card timers, freeze, resume, dismiss |
| `src/components/ToastStack.tsx` | rewritten | pointer handlers wired to the two modules; the stack renders whatever the queue holds |
| `src/App.tsx` | 13 call sites | `useToasts()` replaces the local `useState<Toast[]>` and its `push`; `MOCK_TOAST` import gone |
| `src/mock.ts` | −9 lines | `MOCK_TOAST` deleted — the thresholds now have one home; the file is also out of the Tailwind scan roots now |
| `src/index.css` | +25 lines | `--toast-shift` in `@theme static`, the `.toast-card` rules that read it, and two `@source not` exclusions |
| `src/time.ts` | 1 line | one comment word changed, `collapse` to `merge` — see the scan-root section |

## Decisions

**The countdown lives in a store, not in a component.** SPEC §2 rejects jsdom, and a `setTimeout` inside
`useEffect` cannot be scored without one: the node environment has no document to mount into. So the
queue is a plain object — `snapshot / subscribe / push / dismiss / hold / release` — that takes its clock
as an argument (`{now, setTimer, clearTimer}`, the same injection `readItems(storage, now)` uses since
T006), and React is only its second consumer. Every number in the acceptance list is therefore proven
against a fake clock that this suite advances by hand, and the component keeps exactly the parts that
need a real element: measuring the card, capturing the pointer, writing two style properties.

**The drag module takes numbers, never an event.** `endDrag(drag, {width, now, cancelled})` is handed the
card's measured width and a timestamp instead of a `PointerEvent`, which is what lets the file hold no
DOM at all — the acceptance line, tested as law rather than as intent: `src/toastDrag.test.ts` reads its
own module's source and asserts the DOM token regex finds nothing in it. The word `clientX` does not
appear there either; the caller subtracts `startX` from it.

**Two deliberate departures from the pinned reference — both approved by the owner on 2027-01-02.**
`docs/ui/prototype.html:855` is the source of every threshold and it is sha256-pinned, so a difference is a
decision and not a slip. The owner reviewed both on PR #10 and nodded to each; the prototype file was not
touched by either nod, and both departures are tested:

- *A card that cannot be measured cannot judge distance.* The reference compares travel against
  `offsetWidth / 3` unconditionally. In React the ref is `null` on the first frame, so an unmeasured card
  reports width 0 and every travel is "past a third of nothing" — a card would fly off the instant it was
  touched. `width > 0` now gates the distance verdict only; the flick verdict still runs, because
  velocity needs no width.
- *A release the pointer was taken away from always springs back.* The reference has no `cancelled`
  path. `onPointerCancel` and `onLostPointerCapture` are real on Android — a system gesture, a notification
  shade — and a card that dismissed itself because the OS borrowed the finger reads as lost data next to a
  law that says dismissing is not undo.

**The cap moved out of the component and into the queue.** `ToastStack` used to render
`toasts.slice(-MOCK_TOAST.max)`; a slice in the view leaves the hidden cards holding live timers, and the
store would still answer `snapshot()` with four cards to anything else that read it. `push` now drops the
oldest entry through the same `remove` path a tap uses, so the discarded card's timer is cleared with it —
measured, not assumed: the suite reads the fake clock's armed list and expects three entries, not four.

**A hold is idempotent, and the second press charges nothing.** `pointerdown` is not the only way a card
ends up held: a pointer that jitters re-enters the handler. Without the `entry.view.held` guard, each
entry subtracts the elapsed span from an already reduced `remainingMs`, and a finger that rests on a card
for three seconds then moves 1 px eats its own read time twice. The guard is the reason `hold` is safe to
call from the event handler unconditionally.

**`clampResume` is applied at both ends.** Once when the finger lands (the card may already be past its
deadline) and again when it lifts (the remainder may be under 600 ms). This is the one place the reference's
minimum read time is enforced, and it is why the queue never has to know the number.

**The stack is a button, so the click guard is the whole interaction contract.** A tap is
pointerdown → pointerup → click, and the pointer path already dismissed or released the card by the time
`click` arrives; `swallow.current` carries the drag's own verdict into that handler and calls
`preventDefault()` on it. The 8 px figure is the reference's `GUARD_PX`, and it is half-open on purpose:
8 px is a finger that trembled, 9 px is a swipe.

## Failing-first evidence (L04)

Both suites were written before the modules existed. With `src/toastDrag.ts` and `src/useToasts.ts` moved
off the tree, `npx vitest run src/toastDrag.test.ts src/useToasts.test.ts` exited 1 with
`Test Files 2 failed (2)`, `Tests no tests` and two
`Error: Cannot find module './toastDrag.ts'` — one per file, since the queue suite imports `TTL_MS` and
`clampResume` from the drag module too. The modules were then written to that red.

Every rule was afterwards broken on purpose, one seed at a time, from a copy of each file kept in `/tmp`
(both modules are new, so `git checkout --` could not have returned them). Each seed was asserted to have
landed — the script re-read the file and counted the replacement — before the run was read, and `red`
below is the failing-test count that run printed.

| Seeded defect | red |
| --- | --- |
| baseline, nothing seeded | 0 |
| the third-of-a-card threshold retuned to `1 / 2` | 3 |
| a release at exactly a third counted as a swipe (`>` → `>=`) | 1 |
| a flick exactly at the threshold ignored (`>=` → `>`) | 1 |
| the elapsed-time floor removed (a same-millisecond release divides by 0) | 1 |
| the click guard widened to every move (`GUARD_PX` → 0) | 2 |
| the swallow made forgetful (sticky `blockClick` removed) | 1 |
| the guard made inclusive at 8 px | 1 |
| the cancelled release allowed to dismiss | 1 |
| an unmeasured card asked to judge distance (`width > 0` → `width >= 0`) | 1 |
| the minimum read time erased (`MIN_RESUME_MS` → 0) | 4 |
| the fade floor removed (`Math.max(MIN_OPACITY, …)` unwrapped) | 2 |
| the fade floor retuned out of the reference (0.35 → 0.2) | 1 |
| an unmeasured card allowed to vanish (`opts.width > 0 &&` dropped from the distance verdict) | 1 |
| the fade asked to divide an unmeasured card (`if (width <= 0) return 1` deleted) | 2 |
| the flick switched off along with the distance (both verdicts gated on `width > 0`) | 1 |
| the newest card paying for the cap | 1 |
| the cap widened by one | 2 |
| a second hold charging the same second twice | 1 |
| a release restarting the whole countdown | 4 |
| a removed card leaving its timer armed | 2 |
| a held card left counting down underneath | 3 |
| the snapshot rebuilt on every read | 1 |
| the default tone changed to `warning` | 1 |
| a released card staying frozen | 2 |

Two seeds were thrown away as *bad evidence* rather than as passing tests, and both are worth the record.
The first replaced half of a `Math.max` call and left an unbalanced parenthesis: the suite could not run,
so it reported no failure at all — the seed now rewrites the whole `return` statement. The second removed
the `held` guard from `hold` and read **red=0 against a green suite**, which is not a weak test but a
masked rule: `clampResume` was flooring the double subtraction up to 600 ms, and the one test that touched
a double hold happened to sit inside that floor. Splitting it into a case that charges a real second twice
(advance 2000, hold, advance 1000, hold) and a case that sits past the deadline made the seed go red, which
is the row above. **A clamp can hide a removed guard: pick the seed so the clamp cannot cover for it.**

## The `transform` token, measured at 474 B

Tailwind v4 scans `src/**/*.{ts,tsx}` for utility candidates, and it reads prose and property assignments,
not just `className`. Spelling the drag offset as `el.style.transform = \`translateX(${dx}px)\`` in
`src/components/ToastStack.tsx` — one line, never a class — makes Tailwind emit its `transform` utility
plus the `@property --tw-rotate-*/--tw-skew-*` registrations behind it and enlarge the shared reset.
Measured on this tree, with only that line swapped and everything else identical:
`index-BsYCfw7p.css` **35,282 B** against the shipped `index-BF_8lORV.css` **34,808 B** — **474 B**, which
is over the 35,000 B css cap in `tools/bundle-budget.json` and would have read
`FAIL bundle sizes` on its own. The same trap cost this repo a `.grow` class in an earlier row; the file
now never names the property, and the movement is spelled only in `src/index.css`, which is not a scan
root. The offset reaches it as `--toast-shift`, declared in `@theme static` for the same reason
`--vt-x/--vt-y` are: the token law requires a declaration before first use. The shipped css was read back
and holds no `tw-rotate`, no `tw-skew` and no bare `.transform{` rule, and both `.toast-card` rules
present. `el.style.opacity` is left inline — `opacity` is not a utility word Tailwind would pay for here,
and the probe build proved the fade costs nothing by carrying it while the transform did not.

## The three edge cases the owner asked to confirm (2027-01-02)

**A zero width cannot divide, and the flick survives it.** `fadeOpacity` answers `1` before any arithmetic
when `width <= 0` (`src/toastDrag.ts:64`), so `width * FADE_WIDTH_FACTOR` is never the divisor of a live
expression. The claim is tested rather than read: `never hands back a number a style attribute cannot read`
walks the widths 0, -1 and -300 against six offsets each and asserts both `Number.isFinite` and the value
`1`. What that seed taught is worth the line — removing the guard does **not** produce an obvious `NaN`:
`Math.max(0.35, 1 - 60/0)` is `Math.max(0.35, -Infinity)` = `0.35`, a finite wrong answer, and the fade
floor is what hides it. The one input that really breaks is offset 0 over width 0, `0/0`, because a `NaN`
written into `opacity` makes the browser drop the whole declaration and the card silently stops fading.
That is the assertion that goes red first (2 tests, table above), which is why the test checks finiteness
and not only the number.

The flick is a separate verdict and stays switched **on**: `width > 0` guards the `distance` conjunct only
(`src/toastDrag.ts:57`), while `velocity` is pixels over milliseconds and needs no measurement of the card.
`keeps reading a flick for a card it cannot measure` pins that, and gating both verdicts on the width — the
"consistency" edit this answer exists to rule out — reddens exactly that test and nothing else.

**A stolen pointer gives the countdown back.** In Chromium, on a card pushed by the header sync button:

| Step | Reading |
| --- | --- |
| `pointerdown`, then a 60 px `pointermove` | bar inline `animation-play-state: paused` — the hold reached the store |
| `pointercancel` | `running`, `--toast-shift: 0px`, `data-dragging` gone, card still on screen |
| queue timer the release armed | **5,781 ms** — the remainder frozen at the press (6,000 minus the 219 ms it took the press to land), not a fresh 6,000 |
| that timer firing | 5,999 ms after the release in wall time (the tab was hidden and clamps its own timers), and the card left the stack: `cardsLeft 0` |
| the same card, `lostpointercapture` instead | `running`, re-armed **5,638 ms**, shift back to `0px`, opacity `1` |

Neither path can leave a card immortal: both call `release`, and `release` is the row the node suite already
scores against a hand-driven clock. One earlier reading of this sequence said `paused` after a cancel and was
thrown out — the waits were 90 ms in a hidden tab, where React's flush had not reached the DOM yet. Re-run at
500 ms per step it reads as the table says.

**The swallowed click cannot leak into the next tap.** There is no timer on the flag: `pointerdown` assigns
`swallow.current = false` (`src/components/ToastStack.tsx:28`) before it starts the new drag, and `onClick`
clears it on the way out too (`src/components/ToastStack.tsx:66`). So a swipe that ends in `pointercancel` —
where the browser hands no synthetic `click` at all — is answered by the *next press*, which is the only
thing that can be a tap. Proven on one card in Chromium: swipe-cancel (bar `running`), then a fresh
`pointerdown` → `pointerup` at the same x → `click`, and the card was dismissed (`t6_dismissedByTap true`).
The flag is also real: a cancelled 60 px swipe followed by a bare `click` on the same card left the card
connected. A plain tap with no swipe before it dismisses, and the ref belongs to one `ToastCard` instance, so
a retired card takes its leftover flag with it.

## The scan roots, re-measured: 51 B of prose and a 243 B headroom

The css cap had 192 B left, so the question was what is actually being paid for. Three answers, all from
built artifacts and not from reading the config.

**Test files are not leaking today, and the exclusion still earns its place.** Adding
`@source not "./**/*.test.ts"` rebuilt a byte-identical `index-BF_8lORV.css` at 34,808 B. That is not a green
light to drop the line, so it was seeded: `overscroll-none` written into a comment in
`src/toastDrag.test.ts` costs **42 B** with the exclusion absent and **0 B** with it present, and the rule
`.overscroll-none{overscroll-behavior:none}` appears only in the first artifact. A guard that never bites is
a guard nobody can tell from a broken one, so the line stays with its measurement next to it.

**`@theme static` costs nothing for `--toast-shift`.** Moving the declaration to a local selector was tried
both ways and both build to **34,808 B and 457 rules**; the only difference in the artifact is where the
declaration is written. Tailwind registers `@property` metadata for its own `--tw-*` variables, not for a
theme variable the project names, so the `static` keyword is not what emits it. The keyword stays because it
is what the rest of the ladder needs (a token built into a string at runtime is otherwise tree-shaken away,
which is how `--color-external` once rendered a status dot transparent) and because the token law in
`tools/verify.sh` greps `var(--x)` out of `*.css` too — a local declaration would still have to live inside
the `@theme` block to be counted as declared. Moving it out would buy 0 B and redden the gate.

**Two rules were being paid for in prose.** Rebuilding with the plain `.ts` files out of the roots dropped
34,808 → 34,757 B, and a rule-level diff named both spenders: `.collapse{visibility:collapse}` (30 B) came
from the word "collapse" in a JSDoc line of `src/time.ts`, and `.table{display:table}` (21 B) from the word
"table" inside Vietnamese mock copy in `src/mock.ts:62`. Neither word appears in a `className` anywhere.
`src/time.ts` was reworded (one comment, `collapse` → `merge`). `src/mock.ts` was **not** — its note copy is
what `docs/ui/baseline/notes-light.png` and `notes-dark.png` pin, so the file left the scan roots instead,
which also stops any future copy from spending budget. Final control: making the root tsx-only *and* dropping
the mock exclusion builds the identical artifact (34,757 B, same hash), so no prose in a plain `.ts` file is
paying for a rule any more.

## Measured (2027-01-02, this branch)

`npm run typecheck` clean · `npm run test` **149 passed in 9 files** (108 from T008, 41 new: 21 drag,
20 queue) · `bash tools/verify.sh` → `GATE: PASS (10 pass, 0 skip)`, exit 0 · bundle
`fonts 101528/110000 · css 34757/35000 · js 275709/305000 · total 416803/450000 raw B`.

Against `main` at `68c5edd`, whose css is 34,626 B: **css +131 B** — the two `.toast-card` rules and one
`@theme` declaration, with the two prose rules of the section above no longer in the bill. The headroom T008
recorded as 374 B is now **243 B**, after a first read of 192 B that the scan-root work returned 51 B from.
**js +2,180 B** for the two modules and the rewritten component; 29,291 B of js headroom left. Fonts
unchanged. The caps file was not read from this branch, let alone edited, and no cap was widened.

**The gate scores these suites through the real path.** With everything staged and `GUARD_PX` set to `0`
on the work tree only — the index untouched, so the seed was never a candidate for the commit —
`bash tools/verify.sh` printed `FAIL  unit tests — exit 1` inside
`GATE: FAIL (1 check(s) failed, 9 pass, 0 skip)` and exited 1. `git checkout -- src/toastDrag.ts` brought
the constant back to 8 and the same command printed `GATE: PASS (10 pass, 0 skip)` with exit 0 over
94 tracked files.

**Verified in a real browser** (Chromium through the desktop harness, dev server on `:5199`, viewport
444x901 — see Not measured). A card was pushed by the header sync button, which is the same
`stack.push` the baseline screenshot shows, and driven through the shipped handlers with synthetic
`PointerEvent`s:

| Observation | Reading |
| --- | --- |
| card box | 420x44 at (12, 763), so a third of it is 140 px |
| at rest | computed `transform: matrix(1, 0, 0, 1, 0, 0)`, `transition: transform 0.2s cubic-bezier(0.2, 0, 0, 1), opacity 0.18s` |
| `pointerdown` | `data-dragging="true"` (so `setPointerCapture` succeeded) and the bar reads `animationPlayState: paused` — the countdown freezes under the finger |
| dragged 60 px | `--toast-shift: 60px`, computed `matrix(1, 0, 0, 1, 60, 0)`, opacity `0.87013` = 1 − 60/(420·1.1) |
| dragged 200 px | opacity `0.5671` = 1 − 200/(420·1.1); released → **card gone** (200 > 140) |
| released after a slow 20 px drag | card **kept**: shift back to `0px`, `data-dragging` removed, opacity 1, bar `running` again |
| the click that followed | card **still there** — the 8 px guard swallowed it; the next tap dismissed it |
| an instantaneous 20 px drag | dismissed: 20 px in the same millisecond is 20 px/ms, a flick by the reference's own `Math.max(1, dt)` rule |
| bar rate, unheld | `scaleX` 0.8249 at 3002 ms → 0.4914 at 5003 ms = 0.1666 per second, exactly 1/6 — a 6 s countdown; the card then retired on its own |
| the whole stack | every card cleared, `document.querySelectorAll('.toast-card').length === 0` |

The held card was also screenshotted against `docs/ui/baseline/toast-light.png`: same badge, same sentence,
same inset, same bar, at the harness's width.

The cancel and tap-reset readings above were taken in a second pass on the same build with the dev server on
`:5173`. Its tab reported `visibilityState: hidden`, so `scaleX` samples of the bar were frozen at 1 and are
not quoted from that pass — it is the pass that read the queue's own timer arms instead, which is not subject
to the frame clock. The `1/6` per second rate in the table above comes from the first pass, where frames were
being drawn.

## Not measured

- **A 390x844 pixel comparison.** The browser harness is fixed at 444x901 — `window.open` with a size was
  blocked and `resizeTo` did nothing — so the card is 420 px wide here rather than the 366 px the baseline
  was taken at. Nothing in the drag path depends on the number (the threshold is a ratio, the fade a
  factor of the measured width), but the eye-check is at a different width and that is stated rather than
  smoothed over. The baseline was not regenerated, because regenerating it at 444 px would break the 390 px
  contract for every other row.
- **A finger.** The events are synthetic `PointerEvent`s dispatched into the real handlers, so the wiring,
  the styles and the React commit order are genuine but the input path is not: `hasPointerCapture` answers
  `false` for them, and nothing here proves what a `touchmove` that the browser hands to the scroller does.
  `touch-pan-y` is the reference's own answer and stays. T016 on a device is the row that can say
  "a finger did this".
- The countdown *freeze* was read as the paused CSS animation and the disarmed fake timer, and the resume was
  read as the re-armed timer length (the 5,781 / 5,638 ms above). What no browser pass gives is a pixel read of
  the bar's remaining length: `release` resumes a paused animation where it stopped, but when the remainder is
  under 600 ms the JS timer fires while the bar still has width left, and that shortening has only ever been
  scored in node.
- That a `pointerdown` on a card also announces itself to assistive tech: the stack is
  `aria-live="polite"` as it was before this row, and no screen reader ran against it.
- Whether three six-second cards is the right feel. The numbers are the pinned reference's and are now
  named in one file, which is what the acceptance asked for; the owner's eye is still the judge.

## Rollback (L19)

```sh
git rm src/toastDrag.ts src/toastDrag.test.ts src/useToasts.ts src/useToasts.test.ts docs/tasks/T009-toast-drag.md
git checkout main -- src/App.tsx src/components/ToastStack.tsx src/index.css src/mock.ts src/time.ts docs/TASKS.md
```

The first removes the four files this row added and this document. The
second puts back the five merged files the row edited: `src/App.tsx` to its local `useState<Toast[]>` and
`push`, `src/components/ToastStack.tsx` to the mock-driven stack with the `slice(-max)` and no pointer
handlers, `src/index.css` without `--toast-shift`, `.toast-card` or the two `@source not` lines, `src/mock.ts`
with `MOCK_TOAST` restored, `src/time.ts` to the reworded comment, and the registry row back to `TODO` with an
empty PR cell. `docs/ui/baseline/` needs nothing: no
screenshot was regenerated, and the toast card is the same card T005 baselined.

## Handed forward

- **243 B of css headroom** is now the tightest budget in the repo — 192 B at first read, plus the 51 B of
  prose rules this row took back. Any row that puts a utility word into `src/**` prose — `transform`, `grow`,
  `grid`, `filter` — can spend it and never notice until the gate reads `FAIL bundle sizes`. The two
  `@source not` lines are what keeps test prose and mock copy out of that bill; dropping either one is a
  measured cost (42 B for a single stray class name), not a style preference. T010's `TemplateSheet`
  day-part cleanup is expected to *return* 144 B of js.
- `src/useToasts.ts` is the only toast state; `src/App.tsx` owns the hook and hands `stack` down. When
  T015 splits `App.tsx` into screens the stack has to stay a single instance above them, not become one
  `useToasts()` per screen — three cards per screen would be nine.
- The queue is built with the default clock. Nothing in the app passes a `ToastClock` yet; it exists so the
  rules stay testable, and T016's device run is where a real timer first carries them.
