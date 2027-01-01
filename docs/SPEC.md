# tempinum — lịch tuần + Pomodoro offline trên Android

**Edition:** `vibe` (`HOUSE_RULES_VIBE.md` v1.12) · **Profile:** `Mobile / embedded` (`android/`, `capacitor.config.ts`) + `UI app (web / desktop)` — phần web (`src/`, `index.html`, `vite.config.ts`) · **Host / OS / Shell:** GitHub (**public**), Linux CI, POSIX sh/bash · **Merge method:** squash · **Check command:** `bash tools/verify.sh` · **Language:** file tracked + commit/PR/gate tiếng Anh, UI + báo cáo owner tiếng Việt (§0) · **Commit attribution:** `Co-Authored-By` và mọi trailer ghi công AI **cấm**

Spec **kỹ thuật** của dự án: sản phẩm, stack, cấu trúc, hợp đồng dữ liệu, gate, roadmap. Luật quy trình dùng chung không nằm ở đây — nó ở `docs/HOUSE_RULES.md` (§4). Đọc hết file này trước khi tạo file nào.

## §0 Sản phẩm là gì

App **lịch lặp theo tuần + Pomodoro chạy offline trên Android**. Lịch phải nhắc được **kể cả khi app đã đóng** → alert do Android bắn qua `@capacitor/local-notifications`, app không canh giờ.

**Chỉ một người dùng, chỉ cục bộ.** Data nằm trong `localStorage` của máy; đường ra duy nhất là tệp JSON (§6). **Không đăng nhập, không account, không cloud** — lane Supabase bỏ khỏi dự án ngày 2026-12-31, nên repo không có `@supabase/supabase-js`, không `supabase/`, không biến `VITE_SUPABASE_*`.

Thân của dự án là **data contract (§6)**, không phải UI. Bản cục bộ dùng được hằng ngày và đứng một mình.

**Ngôn ngữ.** UI: **tiếng Việt-only**. Mọi text còn lại trong repo (comment, docs, CI, commit, output gate): **tiếng Anh**. Báo cáo owner: **tiếng Việt**.

**Ngân sách comment (L21).** Số row (`TNNN`), số `§`, và trạng thái `chưa đo` sống ở `docs/TASKS.md` và task doc — **không** xuất hiện trong comment. Một comment không trích dẫn nổi tài liệu mà nó nhân bản, và tài liệu thì đổi số dòng mỗi ngày.

## §1 Bắt đầu — trạng thái folder

**Bootstrap — agent tự chạy một lần khi repo chưa bootstrap; prompt seed (§9) ghi named yes tường minh của owner cho đúng khối này** (`git init` · tạo repo **public** trên GitHub · seed commit `--allow-empty` + push `main` · thử bật branch protection). Chạy đúng thứ tự:

1. Việc duy nhất của owner: tạo folder repo, chép file này vào `docs/SPEC.md`. Từ bước 2 trở đi là agent.
2. `git init -b main`.
3. `git commit --allow-empty -m "chore(repo): seed"` → tạo repo **public** trên GitHub (`gh repo create --public --source . --remote origin`) → `git push -u origin main` → thử bật branch protection cho `main` qua `gh api`: require a PR + require status check `verify` — free plan làm được vì repo public, và đó là bức tường forge-side cho L10; `gh api` lỗi hoặc check `verify` chưa từng chạy → **dừng mọi push**, in checklist cho owner tự tick: Settings → Branches → rule cho `main`: require a PR + require status check `verify`; protection bật xong mới đi tiếp (L10). Seed commit là commit đầu tiên của repo — push thẳng `main` đúng một lần này là ngoại lệ bootstrap của L10 (prompt seed §9 là named yes tường minh; ngoại lệ này đã ghi trong `HOUSE_RULES_VIBE.md` v1.12, L10). Vibe không có job landing nào — row `DONE` do owner lật trên `main` sau merge (§4, §6).
4. `npm install` **một lần** → `package-lock.json` ra đời — **không** chạy ở bước này: `package.json` là deliverable của T001 nên `npm install` chạy ngay sau khi T001 dựng nó (yes ở prompt seed §9), rồi commit `package-lock.json` cùng PR T001. Đây chính là lần "yes" duy nhất cho bộ dependency ở §2; L18 chỉ đòi lockfile được commit; "yes" ở đây là quy ước repo chặt hơn L18 (dep thường chỉ cần một dòng trong PR body) — lockfile hạ cánh ở T001, không phải một bước bootstrap cũng không phải một row riêng.
5. **Android toolchain (chỉ cần khi tới `T011`/`T016`):** Android SDK + **JDK 21** theo §2 — agent **chỉ kiểm tra đã có chưa**; thiếu → **dừng, in đúng lệnh cài cho owner tự chạy** (agent không dùng `sudo`, quyền bootstrap không kéo dài sang task sau). Máy dev hiện **không có** SDK, `adb`, `sdkmanager`, `gradle`, và JDK đang là **27** — nên `assembleDebug` và device smoke **chạy trên CI hoặc trên máy khác**, không phải ở đây. Không có SDK thì nói rõ, **đừng đổi pin version cho lệnh chạy được** (§2), và đừng coi bước thiếu đó là PASS.

**Dấu hiệu bootstrap xong để agent nhận ra:** `git rev-parse HEAD` ra sha · `origin/main` resolve được. Thiếu bước 2–3 → gate in `SKIP (pre-init)` cho check cần sha, verdict của run đó là `GATE: SKIP (pre-init)` exit `2` — nghĩa là repo chưa bootstrap: agent chạy khối trên một lần rồi chạy lại gate. `package-lock.json` + `node_modules/` không phải dấu hiệu bootstrap — chúng ra đời trong T001 (§1 bước 4). Bước bootstrap nào không chạy được (thiếu auth `gh`/git, không có mạng, thiếu quyền) → **dừng, báo owner đúng bước + output thật**, không tự đổi cách khác.

| Quan sát trong folder                        | Việc đầu tiên                                                         |
| -------------------------------------------- | --------------------------------------------------------------------- |
| folder trống hoặc chỉ có file này            | chạy Bootstrap ở trên một lần, rồi quay lại bảng này — chưa code gì trước khi bootstrap xong |
| đã có `docs/TASKS.md`                        | đọc registry, nhận row sớm nhất chưa `DONE` — hàng đó là việc hiện tại |
| đã có `tools/verify.sh`                      | chạy gate **trước khi tin bất kỳ claim nào** trong registry hay docs   |
| gate ra `GATE: FAIL` / `GATE: SKIP (pre-init)` | đóng cái đỏ trước, báo owner — không nhận task mới · `SKIP (pre-init)` = repo chưa bootstrap → chạy khối Bootstrap ở trên một lần · đọc từng dòng `SKIP (<reason>)` in ra, cái nào đáng ra phải chạy mà bị skip là lỗi — đừng coi là xanh |
| security check/hard gate mới chưa từng đỏ trên mutant | đó chưa phải gate — cấy lỗi vào fixture rồi chạy lại, thấy nó đỏ (L04, §5); prose/markdown không đòi (vibe §3) |

**Thứ tự nhận row là ID, không có tầng nào khác.** Registry đọc từ trên xuống và hàng đầu tiên chưa `DONE` là việc hiện tại; ID của một row bao giờ cũng lớn hơn ID của mọi row nó phụ thuộc, nên đi theo số là đi đúng theo phụ thuộc — hai thứ không còn được phép mâu thuẫn. Một row chỉ được mở branch khi mọi row nó phụ thuộc đã `DONE`; thấy cần artifact của row phía sau thì **dời row đó lên trước và đánh lại ID cho liền dãy** (quy ước repo, không phải luật house: vibe §3 bỏ L23/L22 nên không có ID bất biến và không còn cú dừng chờ owner — agent tự sửa bảng, đánh lại ID liền dãy), không nhảy số, không "làm tắt cái này trước rồi quay lại". Các mốc ID để định vị nhanh: `T001–T003` nền tảng + gate, `T004–T010` UI rồi core, `T011–T013` notifications, `T014–T015` nghiệm thu, `T016–T017` đóng gói. Nhận `T014` khi `T013` còn mở là lỗi quy trình, không phải nhanh hơn.

Không có `.git` là **trạng thái hợp lệ** cho tới khi Bootstrap chạy (owner chép spec → agent chạy khối trên một lần). Gate in `SKIP (pre-init)` cho mọi check cần sha — không FAIL, không PASS — verdict `GATE: SKIP (pre-init)` exit `2`, rồi đi tiếp.

## §2 Stack và pin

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

`"private": true`, `"type": "module"`. Node **22.12+** (sàn engine của vitest; CI chạy 24). Tests cần `npm ci`, **không** `npm ci --omit=dev`. APK cần Android SDK + **JDK 21**, pin qua `JAVA_VERSION` trong workflow.

Pin là **số chép từ một build khác**. Trước khi lock: kiểm từng version thật tồn tại (`npm view <pkg> <version>`). Version không resolve thì báo owner — **đừng tự đổi số cho khớp**.

**TS 7 là lựa chọn có ý thức:** không có compiler API lẫn `tsserver`. Repo này không có nghĩa vụ giống repo nào khác — đừng "đồng bộ" version giữa các dự án.

**Test env: `environment: "node"`.** jsdom **bị từ chối**, không được thêm. Lý do: phần logic thật là thuần (store, time, templates, toast thresholds, alert diff) — chạy trong node, không DOM. UI render soi bằng browser thật.

**Đuôi file trong import là quyết định, không phải style.** Bật `allowImportingTsExtensions` thì **mọi** relative import phải mang `.ts`; tắt thì một cái `.ts` lẻ nổ `TS5097`. Chọn một cực ở commit đầu, ghi vào `tsconfig.json` + `AGENTS.md`, để `npm run typecheck` giữ nó. Đường an toàn: **không chạy file `.ts` bằng `node`** — script phụ trợ trong `tools/` viết `.mjs`.

## §3 Cấu trúc thư mục + module map

```
AGENTS.md  README.md  CONTRIBUTING.md  LICENSE  SECURITY.md  .editorconfig
docs/TASKS.md  docs/HOUSE_RULES.md  docs/adr/ (từ **T001**: ADR 0001–0002)
docs/tasks/TNNN-<slug>.md (tuỳ chọn — hạ cùng task doc thật đầu tiên; không có _TEMPLATE.md)
docs/ui/prototype.html (từ **T004**)  docs/ui/baseline/ (từ **T005**, nơi ảnh Manual AC rơi xuống — xem §7)
index.html  vite.config.ts  tsconfig.json  package.json  package-lock.json
src/  src/components/  tools/verify.sh
capacitor.config.ts  android/            (có từ T011 — xem §7)
.github/workflows/gate.yml  .github/workflows/build-apk.yml
```

**ADR tối thiểu 2 (`docs/adr/`, L20 — quyết định khó đảo):** `0001` stack + pin TS 7, kể cả lựa chọn `allowImportingTsExtensions` (§2) · `0002` datastore cục bộ: `localStorage` + export JSON `version: 4`, không cloud/account (lane Supabase bỏ 2026-12-31, §0, §6).

**Layout phẳng là hợp đồng.** `src/` và `src/components/` là hai folder duy nhất cho tới khi có quyết định khác được ghi trong task doc. Không `src/lib`, không `src/hooks`: mkdir hai folder đó rồi để trống là vi phạm luật "không folder rỗng", và một file layout phẳng bỗng có hai chỗ ở thì mất tính tra được.

**Chủ sở hữu file — danh sách đóng; file gate đọc mà không có row thì báo owner trước khi code.** `index.html` · `vite.config.ts` · `tsconfig.json` · `src/main.tsx` · `src/App.tsx` · `src/types.ts` · `src/vite-env.d.ts` · `src/index.css` (bản skeleton đầu tiên) → **T001** · `tools/verify.sh` → T002 · `docs/ui/prototype.html` · `src/index.css` (toàn bộ token `@theme`) · `src/components/**` → **T004 + T005** (UI dựng trước core) · `src/store.ts` → T006 · `src/testLocalStorage.ts` → **T006** (cần nó ngay ở test đầu, đừng để tới hai row nghiệm thu) · `src/notes.ts` · `src/pomodoro.ts` · `src/syncGuard.ts` → T007 · `src/time.ts` · `src/templates.ts` · `src/templateBuckets.ts` → T008 · `src/toastDrag.ts` · `src/useToasts.ts` → T009 · `src/alertDiff.ts` · `src/notifications.ts` → T012/T013 · `capacitor.config.ts` · `android/` → **T011** · `src/theme.ts` · `src/appearance.ts` → T014 · workflow → T002 dựng khung, owner hạ bản thật.

`src/`: `App.tsx`, `main.tsx`, `store.ts`, `notes.ts`, `pomodoro.ts`, `usePomodoro.ts`, `alertDiff.ts`, `notifications.ts`, `syncGuard.ts`, `templates.ts`, `templateBuckets.ts`, `toastDrag.ts`, `useToasts.ts`, `theme.ts`, `appearance.ts`, `time.ts`, `types.ts`, `index.css`, `vite-env.d.ts`.
`src/components/`: `DayTabs`, `GroupChips`, `ItemRow`, `ItemSheet`, `NotesPanel`, `NowCard`, `PomodoroPanel`, `SettingsPanel`, `TemplateSheet`, `ToastStack`, `icons` — mười một file, không có file account.

**Test file `src/*.test.ts` nằm cạnh module được test.** Storage fake: `src/testLocalStorage.ts`.

**Test phải có (đo bằng `npm run test`):** corrupt ≠ empty + archive key · migration v1→v2 giữ `slotNumber` · id formula và hai id reserved · `dayRangeLabel` + ranh giới bucket `[start, end)` · apply template append, row cũ giữ số · ngưỡng swipe toast là named constant · diff alert (không cancel-rồi-schedule) · syncGuard: sync cũ không được ghi. UI không có env test — soi browser ở viewport 390×844; parity với prototype là nghiệm thu **mắt người** trên baseline `docs/ui/baseline/`, gate chỉ chấm token.

**Mọi form phải `noValidate`.** Browser trả lời input hỏng bằng **tiếng Anh** trước khi hint tiếng Việt của app kịp hiện, và không law quét text nào thấy được điều đó.

**Không có sàn số test trong mục này** (L25): mọi con số test (`N tests`, `M files`) chỉ được ghi khi đếm từ output thật của repo này, kèm ngày đo. Trước T003 không có file test nào tồn tại — lấy số từ bản kế hoạch hay từ repo khác rồi chép vào spec là bịa. Profile `UI app (web / desktop)` còn đòi thêm tối thiểu lint (nếu tương thích) và component smoke test; repo này chưa có cả hai (jsdom bị từ chối có chủ đích, §2) → **mục mở ở §9 chờ owner yes** (thêm bước vào gate hay ghi lý do skip vào `AGENTS.md`), không phải dòng treo vĩnh viễn.

`capacitor.config.ts` — đúng ba field, không plugin config: `{ appId: "com.duzng.tempinum", appName: "Tempinum", webDir: "dist" }`. Notification channel: `tempinum-alerts`.

**Một fact một nhà** (L08): storage keys + schema + export format → `README.md` và `src/store.ts`/`notes.ts`/`pomodoro.ts`; hai timetable mẫu → `src/templates.ts`; bucket phần ngày → `src/templateBuckets.ts`; ngưỡng swipe → `src/toastDrag.ts`; group colour + theme → `src/theme.ts`, `src/appearance.ts`; task state → `docs/TASKS.md`; gate chạy gì → `tools/verify.sh`; lý do của một quyết định khó đảo (stack, datastore, public API — L20) → ADR ở `docs/adr/`; quyết định còn lại → task doc, **không** phải comment của file mang fact đó. Token visual nằm ở `src/index.css`, port nguyên tên biến từ prototype (T004), **không bao giờ inline**.

## §4 Quy trình

Shape block bảy dòng trong `AGENTS.md` (Edition · Profile · Host / OS / Shell · Merge method · Check command · Language · Commit attribution), nhánh `<type>/tNNN-<slug>` (chữ `t` thường theo house), commit message, registry và cách đóng row, task doc (tuỳ chọn — vibe chỉ đòi cho việc nhiều bước), gate chỉ báo cáo (`PASS` / `FAIL` / `SKIP (reason)`), exit code không phải verdict, đỏ trước xanh sau, clean clone, comment, secret, dependency, rollback, trang đầu repo, PR summary bốn mục, ngôn ngữ docs-English/UI-Vietnamese: hết thảy nằm ở `docs/HOUSE_RULES.md` (bản gốc `notes/HOUSE_RULES_VIBE.md` v1.12, luật L02–L21 + L24-lite + L25; L01, L22, L23 bị bỏ nên note không trích), chép nguyên văn xuống repo ở skeleton T001 (§7) và không sửa ở phía repo (L08, L24-lite); `AGENTS.md` khai `Edition: vibe` + đúng version đã chép. Note vẫn trích vài luật ngoài tập gate tối thiểu (L08, L18, L21) — áp đầy đủ như mọi luật của bản vibe, không phải ngoại lệ.

Ba chỗ repo cụ thể hoá luật chung (mỗi chỗ được chép vào `AGENTS.md` với đủ trường house đòi):

- **Gate có trạng thái skip theo registry** `SKIP (<Tnnn> chưa DONE)` và `SKIP (pre-init)`: bước của row chưa đóng, và check cần SHA trước seed commit của Bootstrap — cả hai không tính vào số lỗi, nhưng run pre-init có verdict riêng `GATE: SKIP (pre-init)` exit `2` (§5) nên không trái L02; clean clone (L06) chỉ đòi được sau Bootstrap §1. `SKIP (<Tnnn> chưa DONE)` đọc thẳng ô `Status` của row mà bước gate mang ID (§1, §5). Đúng ba trạng thái của vibe §3: `PASS` / `FAIL` / `SKIP (reason)` — không có tầng trung gian.
- **Đóng row** theo vibe §6: PR còn mở thì row để `DOING` + `PR #N` ở `Notes/PR`; merge xong **owner** lật `DONE` trên `main` (trực tiếp hoặc cuộn vào PR kế tiếp) với `PR #N` — agent không bao giờ push `main` (L10; ngoại lệ duy nhất là seed commit một lần của Bootstrap §1) và **không gate nào ép** việc lật; không có job CI nào đọc forge API (vibe §3). Bước registry trong §5 vì vậy chỉ chấm khuôn tại local: bốn cột `ID`, `Task`, `Status`, `Notes/PR`, `Status` trong tập bốn trạng thái, row `DONE` mang `PR #N` (hoặc `@ <sha>` khi việc không có PR) ở `Notes/PR` — không claim gì về `main`. Owner commit thẳng `main` chỉ cho việc không có PR; agent vẫn dừng ở PR (L10). Bằng chứng thật — lệnh đã chạy, output capture — nằm ở task doc cho việc nhiều bước.
- **Hồ sơ `UI app (web / desktop)` phần web thiếu component/e2e vì jsdom bị từ chối có chủ đích (§2)** — minimum đó thành **mục mở** ở §9 chờ owner yes, hoặc ghi lý do skip hẳn vào `AGENTS.md`; im lặng không phải skip. Profile `Mobile / embedded` nghiệm thu bằng manual device note ở task doc T016 (§7).

Vibe bỏ stage nên L20 (ADR) áp đầy đủ từ ngày đầu: `docs/adr/0001`–`0002` hạ ở skeleton T001 (§3, §7) — không còn diện "hiệu lực chờ".

## §5 Gate và laws

```sh
bash tools/verify.sh     # verdict duy nhất — chỉ báo cáo, không sửa tree
```

**Trình tự:** preconditions (`node`/`npm`/lockfile/`node_modules` — thiếu là **FAIL, không phải skip**) → registry khuôn: bảng đúng bốn cột `ID`, `Task`, `Status`, `Notes/PR`, không lệch cột, `Status` trong `{TODO, DOING, DONE, DROPPED}`, row `DONE` mang `PR #N` (hoặc `@ <sha>` khi việc không có PR) ở `Notes/PR`; file trong `docs/tasks/` phải tên `TNNN-<slug>.md` và có row `TNNN` — task doc là **tuỳ chọn** theo vibe §3; "PR #N đã merge vào `main` chưa" **không** nằm trong phép kiểm local: vibe §6 — row `DONE` do **owner** lật trên `main` sau merge, gate không ép và không có job nào đọc forge API (vibe §3) → `tsc --noEmit` → `vitest run` → **secret / machine-path scan**: quét **cả hai** — pattern secret·key·đường dẫn máy trong **nội dung** mọi file tracked, **và** tên file nhạy cảm `android/local.properties` · `*.jks` · `*.keystore` xuất hiện trong git index — bật từ **T002** cùng khung workflow (L15/L17; repo ký APK nên keystore là rủi ro thật, quét nội dung không thôi thì bỏ lọt đúng món dễ lọt nhất) → token law (bật từ **T004**, xem dưới) → `vite build` → bundle sizes → tự kiểm gate không ghi gì vào tree.

**Verdict contract:** một dòng tổng ở cuối, in sau các bước; literal đúng từng chữ.

| Điều kiện | Literal trên stdout | Exit |
|---|---|---|
| Không có `FAIL` (còn lại `PASS` hoặc `SKIP (reason)`) | `GATE: PASS (<a> pass, <s> skip)` | `0` |
| Có ≥1 `FAIL` | `GATE: FAIL (<N> check(s) failed, <a> pass, <s> skip)` | `1` |
| Repo chưa có commit nào | check cần SHA in `SKIP (pre-init)`; không có gì chạy thật → `GATE: SKIP (pre-init)`: chưa có gì trên đĩa thì gate không được cấp mã xanh (L02) | `2` |

Mỗi check chỉ có **ba trạng thái**: `PASS`, `FAIL`, `SKIP (<reason>)` (vibe §3). `<a>` = số check pass thật, `<s>` = số check skip; `SKIP` **không** cộng vào `<N>`. **`FAIL` thắng**: run vừa có FAIL vừa có SKIP → `GATE: FAIL` exit 1, các check kia vẫn in trạng thái. Dòng tổng bắt buộc mang `<a> pass, <s> skip`; riêng `GATE: SKIP (pre-init)` chỉ in khi chưa có gì chấm được — chưa có commit thì gate chưa đo gì, in PASS là tự lừa (L02). Không có tầng trạng thái trung gian nào (INCOMPLETE / UNVERIFIED / UNPROVEN / PENDING / DELEGATED / CLOSE-PENDING đều bị bỏ theo vibe §3) — thứ gì không PASS thì là FAIL kèm lý do, hoặc SKIP nêu rõ lý do trong danh sách đóng.

| Trạng thái | Khi nào |
|---|---|
| `FAIL` | precondition thiếu hoặc hỏng — **một precondition hỏng là một failure**; artifact của row đã `DONE` mà thiếu |
| `PASS` | check chạy thật và đúng; security check/hard gate chỉ được PASS sau khi đã chứng minh đỏ được trên fixture cấy lỗi (L04, dưới) |
| `SKIP (<Tnnn> chưa DONE)` | bước gate thuộc một row registry chưa `DONE` — đọc ô `Status` của row đó trong `docs/TASKS.md` |
| `SKIP (<reason>)` | **chỉ** runner fact có dòng ở danh sách đóng dưới: `SKIP (pre-init)` · `SKIP (chưa đo)` |

**`SKIP` hợp lệ — danh sách đóng; ngoài ba cái tên dưới đây, thiếu artifact/tool là `FAIL` nêu cái absent:**

| `SKIP` reason | Khi nào |
|---|---|
| `SKIP (<Tnnn> chưa DONE)` | ở trên — đọc từ ô `Status`, không phải runner fact |
| `SKIP (pre-init)` | repo chưa có commit nào — mọi check cần SHA chưa đo gì, verdict `GATE: SKIP (pre-init)` exit `2` |
| `SKIP (chưa đo)` | số tham chiếu chưa đo (L25): gate in số đo, không chấm ngưỡng chưa có; đo xong thì check thành `PASS`/`FAIL`. Từ **2027-01-01** không bước nào còn in nó — `bundle sizes` đã có caps ở `tools/bundle-budget.json` và chấm thật |

**Exit code thật của script: đã đo 2027-01-01 (T002)** — chạy thật, đọc cả stdout lẫn `$?` bằng redirection chứ không qua pipe: `GATE: PASS` → `0`, `GATE: FAIL` → `1`, `GATE: SKIP (pre-init)` → `2`, đúng như bảng trên.

**Nguồn `SKIP` theo registry — rule chốt:** gate **không suy skip từ sự tồn tại của file**. Mỗi bước mang đúng ID row sở hữu nó và đọc ô `Status` của row đó trong `docs/TASKS.md`: chưa `DONE` → `SKIP (<Tnnn> chưa DONE)`; đã `DONE` → bước phải đo thật. Artifact của row đã `DONE` mà thiếu → **FAIL**; row đã `DONE` mà bước của nó vẫn in `SKIP (<Tnnn> chưa DONE)` → **FAIL**. Bước không có row chủ trong registry là lỗi gate → `GATE: FAIL` exit `1` (orphan deliverable) — báo owner, không im lặng bỏ qua. Bước nào suy skip từ "thiếu file này chắc chưa tới lượt" sẽ **tự xanh khi file bị xoá nhầm**.

**Ba mục hồ sơ-minimum chưa có bước chấm — mỗi cái là một mục mở ở §9 chờ owner yes, không phải dòng treo vĩnh viễn; gate không in chúng như PASS và không có dòng `GAP` nào để xoá:** linter cho `src/` (profile `UI app (web / desktop)` đòi lint nếu tương thích — thêm linter cần "yes" của owner, L18) · component smoke test (jsdom bị từ chối có chủ đích, §2 — soi browser thật + mắt người ở §6, lý do skip ghi hẳn vào `AGENTS.md`) · device-or-emulator smoke (profile `Mobile / embedded` nghiệm thu bằng manual device note có bằng chứng trong task doc T016). Luật chung đòi mỗi minimum *hoặc* một lý do skip ghi trong `AGENTS.md`; im lặng không phải skip.

**Bundle size law:** build in kích thước từng chunk để người so; gate còn đo **raw bytes từng nhóm file trong `dist/`** và chấm với caps ở `tools/bundle-budget.json` — **owner chốt 2027-01-01 (PR #2)**: fonts ≤110000 · css ≤35000 · js ≤305000 · total ≤450000 (nhóm theo đuôi file; `total` tính mọi file nên `index.html` và ảnh chỉ nằm trong `total`). Vượt một cap là `FAIL`; thiếu `tools/bundle-budget.json` hoặc thiếu `dist/` khi T001 đã `DONE` cũng là `FAIL` nêu rõ cái absent, không phải skip (L25 đã có ngưỡng do owner cấp nên không còn cửa `chưa đo` cho bước này). gzip đo mỗi run để in, **thông tin tham khảo, không bao giờ làm đỏ gate**. Đổi cap là quyết định của owner: `tools/bundle-budget.json` là thứ gate đọc để chấm verdict nên nó nằm trong tập L24-lite.

**Token-parity law (T004):** gate đỏ khi `src/` dùng một biến `--*` không có trong `@theme` của `src/index.css`, hoặc khi một file `.tsx` chứa hex inline. `docs/ui/prototype.html` là bản **đối chiếu tĩnh có pin sha256**, không phải asset runtime. Law này chỉ chấm token — nó không chứng minh màn hình *giống* prototype; phần đó là **Manual AC** của T005 trên baseline `docs/ui/baseline/`.

**Cố ý không chạy `npx cap sync android` trong gate** — nó rewrite `android/app/src/main/assets/public`; gate phải không sửa cái nó audit. Muốn refresh assets: `npm run build && npx cap sync android`.

**CI:** `gate.yml` có **một job**: `verify` chạy đúng lệnh gate local (`bash tools/verify.sh`) và là required check duy nhất — không có job landing nào riêng (vibe §3; row `DONE` do owner lật trên `main`, §6). **`gate.yml` không** đặt `on.pull_request.paths:` ở top-level — nó chứa required check `verify`, lọc path nghĩa là một PR chỉ sửa `docs/**` không bao giờ có báo cáo và kẹt deadlock chờ status không tồn tại; `paths:` chỉ dành cho job optional như `build-apk.yml`. `build-apk.yml` chạy mỗi push `main` (+ manual): `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleDebug` → artifact. Push-only build là **post-merge**, không chặn được commit hỏng.

## §6 Dữ liệu và hợp đồng local

`README.md` **là** data contract: chép được schema + id formula từ README mà không phải đọc `src/`. Viết trước code.

**Storage keys.**

| Key                                                                 | Nội dung                                    |
| ------------------------------------------------------------------- | ------------------------------------------- |
| `tempinum:v2:items`                                                 | lịch chính                                  |
| `tempinum:v1:items`                                                 | legacy, chỉ đọc để migrate                  |
| `tempinum:v1:notes`                                                 | ghi chú                                     |
| `tempinum:v1:pomodoro`                                              | thống kê pomodoro                           |
| `tempinum:v1:theme`                                                 | `auto` \| `light` \| `dark`, default `auto` |
| `tempinum:v2:items:corrupt:<ts>` / `tempinum:v1:notes:corrupt:<ts>` | archive bytes hỏng                          |

**Item shape:** `id`, `slotNumber` (unique — sinh notification ID), `title` (≤120 ký tự), `daysOfWeek` (0 = CN … 6 = T7), `startTime`, `endTime`, `remindBeforeMinutes` (0–1439), `note` (≤500), `enabled`, `colorId` (0–7, index vào fixed palette 8 màu), `group` (free-form ≤24 ký tự, rỗng = chưa phân loại). **Ba limit khai báo MỘT lần trong `src/store.ts`**; edit sheet đọc từ đó. Khai lại trong component là phạm "một fact một nhà".

**Notification ID formula:** `1000 + slotNumber * 10 + weekday`. Reserved: `999` = nút test, `950` = pomodoro. Hai id reserved **không được đụng** công thức slot. Công thức không tự va chạm nếu `0 <= weekday <= 6` và `slotNumber >= 0` → **validate ở parser input**, không sửa số học. Trần số slot và số alert mỗi ngày: **chưa chốt / chờ owner**. **Hệ quả:** trần chưa có thì **không code đường overflow** — T013 không được tự chọn một con số, và template full-week 9–11 alarm/ngày (§6 Templates) phải được báo là **chưa biết có vượt trần hay không** thay vì assert vừa.

**Migration v1→v2:** đọc `tempinum:v1:items`, điền `colorId = 0` / `group = ""`, ghi sang key v2. **Key v1 không bị đụng** → `slotNumber` và alert schedule giữ nguyên.

**Corrupt ≠ empty.** Byte app không đọc nổi (JSON cụt, value không phải array, row không lọt schema) → báo **corrupt**, không phải rỗng: phần sống sót vẫn hiện, **không gì được ghi ngược**, byte gốc copy sang khoá `…:corrupt:<timestamp>`. Auto-save nối lại khi người dùng làm một hành động có chủ đích; toast nêu tên khoá archive. Key chưa từng viết = lịch trống, **vẫn hợp lệ**.

**Export/Import JSON — `version: 4`.** File có hai key metadata tầng cao nhất: `"app": "tempinum"` và `"version": 4`, cùng ba khối `items`, `notes`, `pomodoro`. Thiếu `app` thì import **từ chối**, không phải cảnh báo mềm. Import mở file v1/v2/v3 vẫn chạy: không có `notes` → **để notes trên máy yên**; `"notes": []` → **xoá có chủ đích**. `pomodoro` đọc cùng cách và viết **absent thay vì null** khi không có gì để nói; `"days": {}` là history **thật sự rỗng**.

**Đọc chưa phải là áp dụng.** Import restore lịch + notes nhưng **để statistics trên máy nguyên vẹn**. **Một pomodoro đang chạy không bao giờ đi theo file** (`endsAt` là absolute stamp trên máy khác) — toast nói rõ. `"items": []` = backup của lịch đã dọn → restore đúng bằng vậy. File **toàn row hỏng thì bị từ**, vì nhập nó là một wipe. `slotNumber` thiếu/trùng được cấp lại; `id` trùng nhận id mới — import **đếm bao nhiêu cái nó cấp lại**. **Ba sample item chỉ load khi cả hai key chưa từng tồn tại** — xoá hết thì app không tự re-seed.

**Notes.** Key `tempinum:v1:notes`, shape `{ id, text, createdAt, updatedAt, pinned }`. `text` cap 500 như note của item. Note rỗng **không bao giờ được lưu**. `updatedAt` không bao giờ trước `createdAt`; cả hai stamp **clamped vào range một `Date` giữ được** — số phi lý thành date xa nhất biểu diễn được, không crash. Order: pinned trước rồi mới sửa nhất — **cả trong panel, trong key và trong file export**. Notes không liên kết item, không nằm trong migration.

**Templates.** Hai timetable dựng sẵn — **Sinh viên** và **Người đi làm** — trong `src/templates.ts`, vào từ Cài đặt / Báo thức → Thời gian biểu mẫu. Mỗi cái: **12 bloc từ 05:30 tới trước nửa đêm, lặp y hệt 7 ngày**. Chỉ bloc cần thông báo mang alert (**5** phía sinh viên, **4** phía người đi làm) → một tuần đầy là 9–11 alarm/ngày. Apply thì **append**: không xoá gì, row cũ giữ `slotNumber` (nên giữ alert ID), row template lấy số thấp nhất còn trống. **Không storage key mới, không schema change.** **Giờ cụ thể của 12 bloc: chưa chốt / chờ owner** — dựng file với đúng số bloc, để owner điền giờ.

Preview nhóm bloc theo bốn phần ngày trong `src/templateBuckets.ts` (Sáng < 11:00, Trưa tới 13:59, Chiều tới 17:59, Tối sau đó). Bloc `[start, end)` kết thúc **đúng** ranh giới thuộc phần **sớm hơn**. Bloc crossing giữ row ở phần nó **bắt đầu**, lặp bên dưới thành dòng "kéo dài đến" — **preview-only, không thêm item**.

**Day list.** Row dành ~176 text pixel cho title trước. Ngày liên tiếp collapse thành span (`T2–T6`, `T6–CN`) qua `dayRangeLabel` trong `src/time.ts`; bloc có mặt cả bảy ngày đọc **Mỗi ngày**; remind 0 phút đọc **Đúng giờ**. Group pill ngồi trên dòng detail, **không cạnh title**, và **biến mất khi group đó đang là filter**. Chip đếm **ngày đang chọn**. Hai row cuộn ngang fade ở mép (`edge-fade-x`), không cắt giữa glyph.

**Group colour:** một màu ở mọi nơi nó xuất hiện, `groupColorFor` hash label vào palette 8 màu — **cố ý độc lập với `colorId`** của row. Hai label có thể ra cùng màu: **text là identifier, màu chỉ để scanning**.

**Toasts.** Stack tối đa **3 card, mỗi card 6 giây**. Card là button thật (tap dismiss) và swipe được: drag theo ngón một-một, release quá **1/3 chiều rộng card** thì bay, ngắn hơn thì bật lại. **Mọi drag quá ~8px nuốt `click` browser bắn sau đó.** Countdown **đóng băng khi ngón tay còn trên card**, nối lại với đúng thời gian còn lại, **không bao giờ dưới 600ms**. Mọi threshold là **named constant trong `src/toastDrag.ts`** — file không giữ code DOM nào. Nhiều warning gom về **một** card, ba dòng đầu + `và N nữa.` Dismiss **không phải undo** — không gì chạm `syncNotifications`.

**Pomodoro.** Key riêng `tempinum:v1:pomodoro`. Session tiến trên **wall clock** (`endsAt`) → timer đúng khi app đóng, lật sang break khi mở lại. Presets 15/25/50 phút; short break 5; long break 15 sau mỗi 4 session; break xong về idle. Stats đếm sessions + minutes theo **device-local day**, giữ **60 ngày gần nhất**; từ `version: 4` chúng đi trong export. Alert pomodoro dùng **chung id `950`** nên chỉ một entry được arm: app mở thì mỗi lần đổi session ↔ break đều re-arm (cả session lẫn break đều báo hết); app đóng thì chỉ entry arm lần cuối mới nổ — `allowWhileIdle` là **được thiết kế** để sống qua Doze, **phải đo trên máy thật mới được coi là đúng**. Một break bắt đầu khi app tắt **không bao giờ tự báo**.

**Notifications trên device — ba thứ manifest phải khai, thiếu thì chỉ có alert im lặng:** `POST_NOTIFICATIONS` (API 33+ là runtime permission; không grant thì plugin trả về như thành công mà không có chuông). Exact alarms: `SCHEDULE_EXACT_ALARM` (API 31+, user thu hồi được — phải check state trước khi schedule và có đường tới screen cài đặt) **hoặc** `USE_EXACT_ALARM` (API 33+, auto-grant, Play sẽ soi) — dùng cái nào: **chưa chốt / chờ owner**. Channel `tempinum-alerts` phải tạo **trước** khi schedule (API 26+, không channel là drop không exception). **Mọi đường từ chối phải được xử lý**: app nói rõ vì sao alert không chạy.

**Device checklist sau khi cài** (bỏ qua là alert im lặng): App info → Pin → **Unrestricted** → cấp permission notification + exact alarms nếu máy hỏi → Cài đặt / Báo thức → **Test thông báo sau 5 giây** → **Đồng bộ lại báo thức**.

## §7 Roadmap — T001–T017, chạy thẳng một dãy

Đơn vị tổ chức duy nhất là row: **không có phase, không có nhóm trung gian nào khác**. Registry đọc từ trên xuống và hàng đầu tiên chưa `DONE` là việc hiện tại. Row phụ thuộc bao giờ cũng có ID nhỏ hơn; phát sinh ra hàng ngược thì **đánh lại ID cho đúng chỗ** (quy ước repo, không phải luật house: vibe §3 bỏ L23/L22 nên không có ID bất biến và không còn cú dừng chờ owner — agent tự sửa bảng, đánh lại ID liền dãy, tách row khi thấy quá lớn), không nhảy số, không "làm T010 trước rồi quay lại T006". Mỗi row chỉ đóng khi `bash tools/verify.sh` in đúng dấu hiệu **và** security check/hard gate của row đã chứng minh đỏ được (vibe §3 miễn failing-first test cho prose/markdown); docs của mỗi row: registry có bốn cột `ID`, `Task`, `Status`, `Notes/PR` — §5 đọc đúng ô `Status` đó, không suy từ file; task doc `docs/tasks/TNNN-<slug>.md` chỉ cho việc nhiều bước (tuỳ chọn theo vibe §3), ADR `0001`–`0002` ở `docs/adr/`. `—` = chưa có env test được, phải soi browser / thiết bị thật và ghi rõ chưa đo.

**T001–T003 — nền tảng + gate.** `AGENTS.md` (shape block bảy dòng vibe + laws + routing) → `README.md` (data contract + text About) → `docs/HOUSE_RULES.md` (**chép nguyên văn** `notes/HOUSE_RULES_VIBE.md` v1.12, luật L02–L21 + L24-lite + L25; L01, L22, L23 bị bỏ nên note không trích — không tự soạn luật placeholder, không sửa nội dung ở phía repo) → `CONTRIBUTING.md` → `LICENSE` (All Rights Reserved) → `SECURITY.md` → `.editorconfig` → `docs/TASKS.md` (bốn cột `ID`, `Task`, `Status`, `Notes/PR` — nguồn duy nhất của `Status` mà gate đọc, §5) → `docs/adr/0001` stack + `docs/adr/0002` datastore (quyết định khó đảo, L20; ADR đầu tiên hạ luôn folder `docs/adr/`) → **`index.html` + `vite.config.ts` + `tsconfig.json` + `src/main.tsx` + `src/App.tsx` + `src/types.ts` + `src/vite-env.d.ts` + `src/index.css` (T001 — không có tám file này thì `npm run typecheck` của T003 và bước `vite build` của gate không có gì mà chạy)** → `tools/verify.sh` → `.gitignore` → workflow. `docs/HOUSE_RULES.md` phải được `AGENTS.md` **khai `Edition: vibe` + đúng version đã chép** để bản lệch bị nhìn thấy thay vì âm thầm chạy. Ba file `LICENSE`/`SECURITY.md`/`.editorconfig` có ở đây vì repo **public** ngay từ commit đầu (licence phải có trước public commit; `SECURITY.md` optional cho repo public; `.editorconfig` thuộc khối "Plus" ngày đầu) — **không** phải mục mở; `LICENSE` nằm trong skeleton thì row licence sau chỉ còn việc README §Licence + holder/năm. `docs/tasks/` hạ cùng task doc thật đầu tiên — tuỳ chọn theo vibe §3, không có `_TEMPLATE.md`. `package.json` + `package-lock.json` sinh ngay trong T001 (§1 bước 4): T001 viết `package.json` rồi chạy `npm install` một lần (yes ở prompt seed §9) → lockfile ra đời cùng row; các row sau chỉ khai script, `npm ci` là thường lệ.

```sh
mkdir -p src/components tools docs/adr .github/workflows
```

| ID   | việc                                   | Đóng khi                                                              |
| ---- | -------------------------------------- | ---------------------------------------------------------------------- |
| T001 | skeleton Vite + React đủ để build, **`README.md` là data contract**, `package.json` + `npm install` một lần (yes ở prompt seed §9) → `package-lock.json`, ADR 0001–0002 | `npm run build` ra `dist/`; `npm run typecheck` 0 lỗi trên chính nó; `tsconfig` chốt một cực cho import extension (§2) ngay commit này; ADR 0001–0002 có trong `docs/adr/`; chép được schema + id formula từ README mà **không đọc `src/`** |
| T002 | `tools/verify.sh` + preconditions + registry khuôn + secret scan + khung `gate.yml` | thiếu node/npm/lockfile/`node_modules` → **FAIL**; `bash tools/verify.sh` in dòng tổng đúng khuôn §5 (`GATE: PASS (<a> pass, <s> skip)` với bước chưa tới `SKIP (<Tnnn> chưa DONE)`); **và** đã tận mắt thấy `GATE: FAIL (<N> check(s) failed, <a> pass, <s> skip)` trên fixture cấy lỗi của secret scan (L04); pre-init in `GATE: SKIP (pre-init)` exit 2 |
| T003 | text trong repo sang Anh               | `npm run typecheck` 0 lỗi; **UI vẫn tiếng Việt** — hai cái dễ đảo      |

**T004–T010 — UI trước, xương sống sau.** Bảy ID là bảy branch, bảy PR — đừng gộp. Thứ tự là **clone giao diện trước, rồi vừa viết core vừa áp vào màn đã có**: T004 hạ prototype + token, T005 dựng đủ màn bằng mock, từ T006 trở đi mỗi row core nối thẳng vào screen đang render chứ không dựng UI ở cuối dãy. Logic thuần vẫn chạy trong node. **Contract §6 vẫn là gốc**: type của mock sinh từ data contract, prototype chỉ mua phần hình.

| ID   | việc                                                    | Đóng khi                                                               |
| ---- | -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| T004 | vendor prototype + port token: chép bản HTML gốc → `docs/ui/prototype.html` kèm sha256, port **32** biến `--md-*` (khai cả 2 theme, 64 dòng) sang `@theme` trong `src/index.css`, self-host Be Vietnam Pro, thêm law **cấm hex inline** vào `tools/verify.sh` | `npm run build` sạch; law mới **FAIL** trên fixture hex inline rồi revert; không còn font/CDN nào gọi ra ngoài |
| T005 | clone **4 tab** (`schedule notes pomodoro settings`) + **4 sheet** (`item note template export`) từ prototype — `tab-account` và `auth-sheet` **không dựng**; nối mock adapter mang type của §6 | đủ màn ở 390×844 với dữ liệu mock + nhãn `MÔ PHỎNG`; screenshot baseline commit ở `docs/ui/baseline/`; parity là **Manual AC** — máy không soi được |
| T006 | `src/store.ts` — schema, keys, export format             | ba limit khai báo một lần; corrupt ≠ empty: **giữ archive, đừng xoá**        |
| T007 | `src/notes.ts` + `src/pomodoro.ts` + `src/syncGuard.ts`  | `npm run test` xanh; sync bị vượt trong lúc chờ **không được ghi**          |
| T008 | `src/time.ts` → `templates.ts` → `templateBuckets.ts`    | `dayRangeLabel` + bucket `[start, end)` đúng; apply **append**               |
| T009 | `src/toastDrag.ts` → `src/useToasts.ts`                  | threshold là named constant; file drag không có DOM; drag >8px nuốt `click` |
| T010 | màn lịch + màn pomodoro **bỏ mock, đọc `src/store.ts` thật**  | test + build xanh **và** nhìn thật trong browser 390×844; không màn nào còn chạy dữ liệu của T005   |

**T011–T013 — notifications đúng trên thiết bị.** Ba row này đi theo đúng thứ tự: `android/` phải có trước (`T011`), rồi diff (`T012`), rồi module arm (`T013`).

| ID   | việc                            | Đóng khi                                                           |
| ---- | ------------------------------- | ---------------------------------------------------------------------- |
| T011 | `capacitor.config.ts` + `npx cap add android` + ba khai báo manifest của §6 | `android/` tồn tại và **được commit**; `npx cap sync android` chạy sạch; manifest có `POST_NOTIFICATIONS` + **một** trong hai exact-alarm permission |
| T012 | sync bằng **diff** (`alertDiff`) | một slot đổi → diff, không cancel-rồi-schedule từng entry             |
| T013 | `src/notifications.ts`          | id = `1000 + slotNumber * 10 + weekday`; **999/950 reserved**         |

**Vì sao `android/` phải ở T011 chứ không phải cuối dãy:** `npx cap add android` trước đây không xuất hiện ở row nào, trong khi `cap sync android` (§5, `build-apk.yml` §5) và ba khai báo manifest (§6) đều giả định `android/` đã tồn tại — tức chặng notifications cần artifact mà roadmap chỉ hạ ở hai row cuối. T011 vá khoảng đó, và `android/` từ lúc có mặt là **artifact được commit**, không phải thư mục build.

**T011 chỉ hạ được khi Android SDK + JDK 21 có trên máy** (agent kiểm tra ở §1 bước 5; thiếu → dừng, in đúng lệnh cài cho owner tự chạy — agent không dùng `sudo`). Máy dev chưa có thì row giữ `TODO`, còn các step Android in **`SKIP (T011 chưa DONE)`** — trạng thái đúng, không phải FAIL, **không** đổi pin, **không** suy ra `android/` từ code. Gate không còn khái niệm nào khác ngoài ID row: một bước thuộc row nào thì mang đúng ID của row đó, và chỉ đổi sang đo thật khi row kia `DONE`.

**Tách đôi chặng T011–T013 để vẫn đo được trên máy không có device:** phần thuần logic (`alertDiff`, id formula, hai id reserved, validate `slotNumber`/`weekday` ở parser) chạy `npm run test` trong node và **đo được ngay**; phần arm thật trên thiết bị (channel tạo trước schedule, permission grant, `allowWhileIdle` qua Doze) là **dấu hiệu thủ công**, ghi `chưa đo trên thiết bị` cho tới khi có máy. Một row trong chặng này không được flip `DONE` bằng nửa đầu rồi claim nửa sau, và dãy không nhảy qua row chưa đóng để lấy row sau.

**T014–T015 — nghiệm thu Material 3 + IA.** Token đã vào từ T004; hai row này kiểm lại sau khi core thật nối vào màn, không dựng lại giao diện.

| ID   | việc                                        | Đóng khi                                                                                       |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| T014 | re-check token + type scale trên màn thật | 8 type roles; tonal ladder monotonic **cả 2 theme**; law inline-hex vẫn PASS; mọi form `noValidate` |
| T015 | bottom nav điều hướng **dữ liệu thật** + tách `App.tsx` thành screen      | mỗi screen một file; 4 tab chuyển được giữa dữ liệu thật; count semantics đúng                        |

**T016–T017 — đóng gói.**

| ID   | việc                            | Đóng khi                                                                                             |
| ---- | ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| T016 | Capacitor + APK                 | build ra APK; **device smoke lần đầu**; `Mobile / embedded` minimum (manual device note) vẫn **mở** tới khi smoke chạy trên máy thật |
| T017 | `README.md` §Licence + holder/năm — `LICENSE` (ARR) đã ở skeleton T001, row này không tạo lại file | `LICENSE` mở đầu `All Rights Reserved`; README §Licence nói cùng câu, holder + năm điền thật; hai chỗ khớp |

**Milestone — chỉ là mốc trên dãy ID, không phải một tầng tổ chức nào khác:** M1 = hết **T003** (gate tồn tại và cắn được) · M2 = hết **T010** (**đúng giao diện prototype, dùng được hằng ngày**) · M3 = hết **T013** · M4 = hết **T015** · M5 = hết **T017** — M5 đóng **không** có nghĩa `Mobile / embedded` minimum đã đóng: minimum đó (manual device note) chỉ khép khi device smoke chạy thật trên máy và bằng chứng nằm trong task doc của T016 (L03), nên M5 là mốc dãy, không phải verdict của profile.

## §8 Cấm riêng của dự án

Cấm chung (push `main`, force-push, merge, xoá branch/file tracked, đổi remote, `git init`, `sudo`, secret và đường dẫn máy, dependency thiếu "yes") là luật của `docs/HOUSE_RULES.md` — xem L10, L15, L17, L18, L19 — **trừ đúng khối Bootstrap §1** (agent chạy một lần; prompt seed §9 là named yes tường minh của owner: `git init`, tạo repo public, seed commit `--allow-empty` + push `main`, thử bật branch protection; `sudo` không bao giờ thuộc quyền agent — thiếu Android SDK/JDK 21 là in lệnh cho owner tự chạy). Ngoại lệ seed-commit một lần này đã ghi trong `HOUSE_RULES_VIBE.md` v1.12 (L10). Dưới đây chỉ là những thứ repo này cấm thêm, phần lớn đã có chỗ định nghĩa ở trên nên không diễn giải lại: **jsdom** (§2) · **`npx cap sync android` trong gate** (§5) · **sửa `android/` ngoài phạm vi row đang mở** (§7) · **bịa số, lệnh, exit code, threshold, ID law** (L25) — chưa đo thì ghi `chưa đo`, chưa có lệnh thì `—` rồi thiết kế · **coi mock đồng ý với chính nó là bằng chứng, coi `GATE: PASS` nghĩa là alert chạy được trên máy thật** · **`src/lib`, `src/hooks`** (§3 — `docs/adr/` có từ skeleton T001, không còn là thứ để cấm) · **đổi pin version cho lệnh chạy được** (§1 bước 5) · **xoá/đổi một dòng `SKIP (<reason>)` cho báo cáo sạch** (§5).

**`.gitignore` khai ở commit skeleton, danh sách đóng:** `node_modules/` · `dist/` · `android/app/build/` · `android/.gradle/` · `android/local.properties` (chứa đường dẫn máy — **không bao giờ** được track) · `.env*` · `*.jks` · `*.keystore` · `tools/out/`. Missing một dòng ở đây là cách `local.properties` và keystore vào git public repo.

Doc của một quyết định bị đảo thì **ở lại**: registry trỏ tới doc superseded, không sửa không xoá.

## §9 Số còn mở

Mỗi dòng `chưa chốt / chờ owner` ở bảng dưới là một **mục mở** — ở lại bảng này của spec (mở **2027-01-01**), **không** phải row trong `docs/TASKS.md` (registry chỉ có bốn cột `ID`, `Task`, `Status`, `Notes/PR` cho task) và không gate nào đọc bảng này. Kẻ trả lời là owner, không phải agent suy hộ — muốn bỏ một kiểm thì ghi lý do skip vào `exceptions` của `AGENTS.md`, im lặng không phải skip. Hàng nào đóng bằng **số đo** (`chưa đo`) thì không cần owner quyết — đo rồi đổi trạng thái trong cùng commit.

| Mục                                              | Trạng thái                          |
| ------------------------------------------------ | ----------------------------------- |
| Sàn tối thiểu của profile `UI app (web / desktop)` — lint (nếu tương thích) + component smoke test | **mục mở, chờ owner yes** — §3 ghi rõ chưa đo; owner chọn: thêm bước vào `tools/verify.sh` (linter cần "yes" theo L18) hay chấp nhận skip kèm lý do ở `AGENTS.md`; im lặng không phải skip |
| Android SDK + JDK 21 trên máy dev                | **không có** — owner cài (agent kiểm tra rồi in lệnh ở §1 bước 5) hoặc chấp nhận `assembleDebug` chỉ chạy trên CI |
| Device-or-emulator smoke (profile `Mobile / embedded`: manual device note) | **mục mở** — chỉ đóng khi smoke chạy thật trên máy và bằng chứng nằm trong task doc T016; máy dev hiện không có SDK/device |
| Release signing                                  | `build-apk.yml` chỉ có `assembleDebug` — chưa có bước ký release, chưa có tên secret. Recorded gap, đừng bịa tên `SECRETS_*` |
| Nơi viết cảnh báo `app-debug.apk`                | "release notes của artifact" chưa có nhà — chốt: `README.md` §Build hoặc body của artifact job |
| Exit code thật của `tools/verify.sh`             | **đã đo 2027-01-01 (T002)** — `GATE: PASS` → `0`, `GATE: FAIL` → `1`, `GATE: SKIP (pre-init)` → `2`, đọc `$?` bằng redirection chứ không qua pipe |
| Linter cho `src/`                                | **chưa có** — hồ sơ `UI app (web / desktop)` đòi `lint` trong gate minimum; thêm linter cần "yes" của owner (L18) — mục mở, không nằm lại như dòng treo vĩnh viễn |
| Bundle-size budget                               | **đã chốt 2027-01-01 (owner, PR #2)** — caps ở `tools/bundle-budget.json`: fonts ≤110000 · css ≤35000 · js ≤305000 · total ≤450000 raw bytes. Bước `bundle sizes` chấm `PASS`/`FAIL`, gzip in tham khảo. Số đo run đầu: fonts 0 · css 138 · js 218456 · total 218987 |
| `allowWhileIdle` sống qua Doze                   | **chưa đo trên thiết bị**            |
| Trần số slot + số alert mỗi ngày                 | **chưa chốt / chờ owner**            |
| Giờ của 12 bloc hai template                     | **chưa chốt / chờ owner**            |
| `SCHEDULE_EXACT_ALARM` hay `USE_EXACT_ALARM`     | **chưa chốt / chờ owner**            |
| Release keystore: tên secret, đường lưu          | **chưa chốt / chờ owner** (là secret) |

**Bẫy `app-debug.apk`:** `assembleDebug` ký bằng debug keystore dùng chung của Android (alias + password là public knowledge), nên bất kỳ ai cũng dựng được APK cùng `appId` `com.duzng.tempinum` với cùng chữ ký. APK đó **cài đè được** lên bản debug đang có và giữ data — nói rõ trong release notes của artifact. Bản debug `debuggable=true` → adb đọc được toàn bộ `localStorage`. **Nó không phải bản phát hành và chữ ký của nó không phải danh tính.**

**Prompt seed.** Owner tạo folder repo, ném file này vào folder với tên `docs/SPEC.md`, rồi gõ: `Đọc hết docs/SPEC.md rồi làm theo §1. Tôi đồng ý chạy Bootstrap một lần: git init, tạo repo public trên GitHub, seed commit --allow-empty + push main, thử bật branch protection; và đồng ý npm install một lần ngay sau khi T001 dựng package.json.` — repo chưa bootstrap thì khối Bootstrap §1 là việc đầu tiên; câu "Tôi đồng ý…" là named yes tường minh của owner cho đúng các bước đó, không mở rộng sang task nào khác.
