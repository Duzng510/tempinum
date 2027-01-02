import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { ExportFile, Item, Note, TemplateKey, ThemePreference } from "./types.ts";
import { DAY_LABELS, clockStamp, headerDateLine, minuteOfDay, runningItem, toMin } from "./time.ts";
import { MAX_ITEMS, RESERVED_NOTIFICATION_IDS, buildExport, lowestFree, migrateV1Items, newId, roomForItem, seedIfFresh, writeItems, type ItemsRead } from "./store.ts";
import { createNote, readNotes, reviseNote, sortNotes, togglePin, writeNotes } from "./notes.ts";
import { readStats, statsForExport } from "./pomodoro.ts";
import { SAMPLE_ITEMS, applyTemplate } from "./templates.ts";
import { alertsOnDevice, armTestAlert, syncScheduleAlerts, TEST_ALERT_DELAY_SECONDS, type AlertSyncReport } from "./notifications.ts";
import { readThemePref, resolveTheme, writeThemePref } from "./appearance.ts";
import { usePomodoro } from "./usePomodoro.ts";
import { DayTabs } from "./components/DayTabs.tsx";
import { GroupChips } from "./components/GroupChips.tsx";
import { Icons, statusBattery, statusWifi } from "./components/icons.tsx";
import { ItemRow } from "./components/ItemRow.tsx";
import { ItemSheet, type ItemDraft } from "./components/ItemSheet.tsx";
import { NotesPanel, type NoteDraft } from "./components/NotesPanel.tsx";
import { NowCard } from "./components/NowCard.tsx";
import { PomodoroPanel } from "./components/PomodoroPanel.tsx";
import { SettingsPanel } from "./components/SettingsPanel.tsx";
import { TemplateSheet } from "./components/TemplateSheet.tsx";
import { ToastStack } from "./components/ToastStack.tsx";
import { useToasts } from "./useToasts.ts";

type TabKey = "schedule" | "notes" | "pomodoro" | "settings";

const NAV: [TabKey, string, ReactNode][] = [
  ["schedule", "Lịch", Icons.calendar],
  ["notes", "Ghi chú", Icons.note],
  ["pomodoro", "Pomodoro", Icons.timer],
  ["settings", "Cài đặt", Icons.settings],
];

/* Notification ids and storage keys are diagnostics, not product copy, so they stay behind `?dev=1`.
   It is read here and handed down as a prop: a module a node test imports must not touch `window`. */
const DEV_INFO = new URLSearchParams(window.location.search).get("dev") === "1";

/** One device can fail to ring for two different reasons and the reader needs to know which: a preview in a
    browser has nothing to arm, while a phone whose grant was revoked has everything to arm and won't. */
const UNSUPPORTED_TOAST = "Đồng bộ báo thức chỉ chạy trong ứng dụng trên điện thoại.";
const DENIED_TOAST = "Chưa được cấp quyền thông báo, nên lịch nhắc chưa được hẹn lại. Hãy cho phép trong Cài đặt ứng dụng.";

/** One read per launch. A v1 schedule is carried forward first, because seeding answers to either key
    having existed — the eight sample rows load only on a device that never held a schedule (§6). */
function loadItems(): ItemsRead {
  return migrateV1Items(localStorage) ?? seedIfFresh(localStorage, SAMPLE_ITEMS);
}

export default function App() {
  /* The header date line and the now-card minutes are read from this Date, so the screen has to be told
     when the minute changes: nothing else wakes it. */
  const [today, setToday] = useState(() => new Date());
  const [tab, setTab] = useState<TabKey>("schedule");
  const [themePref, setThemePref] = useState<ThemePreference>(() => readThemePref(localStorage));
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [themeOrigin, setThemeOrigin] = useState({ x: 0, y: 0 });
  const [day, setDay] = useState(today.getDay());
  const [group, setGroup] = useState<string | null>(null);
  const [firstRead] = useState(loadItems);
  const [items, setItems] = useState<Item[]>(firstRead.items);
  const [corruptKey, setCorruptKey] = useState<string | null>(firstRead.archiveKey ?? null);
  const [firstNotes] = useState(() => readNotes(localStorage));
  const [notes, setNotes] = useState<Note[]>(firstNotes.notes);
  const [notesCorruptKey, setNotesCorruptKey] = useState<string | null>(firstNotes.archiveKey ?? null);
  const stack = useToasts();
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateKey, setTemplateKey] = useState<TemplateKey>("student");
  const pomo = usePomodoro(localStorage);

  /* Armed to the next minute boundary instead of polling, so the clock cannot drift a second behind the
     wall it is meant to show. A hidden tab gets its timers throttled, so coming back to the foreground
     re-measures at once rather than waiting for whatever the browser decided to fire. */
  useEffect(() => {
    let timer = 0;
    const arm = () => {
      timer = window.setTimeout(() => {
        setToday(new Date());
        arm();
      }, 60_000 - (Date.now() % 60_000));
    };
    arm();
    const resync = () => {
      if (document.visibilityState === "visible") setToday(new Date());
    };
    document.addEventListener("visibilitychange", resync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resync);
    };
  }, []);

  /* Only an "auto" device follows the system, and it has to notice mid-session: the WebView keeps the page
     alive while the OS moves between its own light and dark schedules. */
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const nextSlot = () => lowestFree(new Set(items.map((i) => i.slotNumber)));

  /* The screen and the key change together, and only because the owner asked for it. That is what lets a
     stored copy that could not be read keep its original bytes until the first deliberate edit repairs it. */
  function commitItems(next: Item[]) {
    setItems(next);
    setCorruptKey(null);
    writeItems(localStorage, next);
  }

  function commitNotes(next: Note[]) {
    const ordered = sortNotes(next);
    setNotes(ordered);
    setNotesCorruptKey(null);
    writeNotes(localStorage, ordered);
  }

  const visibleItems = useMemo(
    () => items.filter((it) => it.daysOfWeek.includes(day)).sort((a, b) => toMin(a.startTime) - toMin(b.startTime)),
    [items, day],
  );

  const shownItems = group ? visibleItems.filter((it) => it.group === group) : visibleItems;
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of visibleItems) if (it.group) counts.set(it.group, (counts.get(it.group) ?? 0) + 1);
    if (group && !counts.has(group)) counts.set(group, 0);
    return [...counts.entries()];
  }, [visibleItems, group]);

  const editingItem = editingItemId ? items.find((i) => i.id === editingItemId) ?? null : null;
  /* The card answers "what is happening now", so it is read against the machine clock and not the tab: a
     row belonging to another weekday cannot be running today, which is what leaves it off every tab but
     today's. The same instant goes to the bar, so the headline and the fraction cannot disagree. */
  const nowItem = runningItem(visibleItems, today);

  const exportPreview: ExportFile = useMemo(
    () => buildExport({ items, notes, pomodoro: statsForExport(readStats(localStorage).stored) }),
    [items, notes, pomo.view.sessions, pomo.view.minutes],
  );

  useEffect(() => {
    const root = document.documentElement;
    const paint = resolveTheme(themePref, systemDark);
    root.style.setProperty("--vt-x", `${themeOrigin.x}px`);
    root.style.setProperty("--vt-y", `${themeOrigin.y}px`);
    const animatable = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!animatable.startViewTransition || prefersReducedMotion()) {
      root.setAttribute("data-theme", paint);
      return;
    }
    animatable.startViewTransition(() => root.setAttribute("data-theme", paint));
  }, [themePref, themeOrigin, systemDark]);

  /* The sync answers with what moved, so the sentence the reader gets is counted from the diff rather than
     written ahead of it. A device that holds the schedule already is told exactly that, and a refusal is
     named by its reason instead of looking like a successful sync. */
  function tellSync(outcome: AlertSyncReport) {
    if (outcome.status === "unsupported") return stack.push(UNSUPPORTED_TOAST, "warning");
    if (outcome.status === "denied") return stack.push(DENIED_TOAST, "warning");
    if (outcome.armed === 0 && outcome.cancelled === 0) return stack.push("Đã đồng bộ bằng diff: lịch nhắc đang khớp.");
    stack.push(`Đồng bộ lại báo thức: hẹn lại ${outcome.armed} chuông, huỷ ${outcome.cancelled}, giữ nguyên ${outcome.kept}.`, "success");
  }

  async function syncAlarms() {
    try {
      tellSync(await syncScheduleAlerts(alertsOnDevice, items));
    } catch {
      stack.push("Không hẹn lại được báo thức trên thiết bị này.", "warning");
    }
  }

  async function testAlarm() {
    try {
      const outcome = await armTestAlert(alertsOnDevice);
      if (outcome.status === "unsupported") stack.push(UNSUPPORTED_TOAST, "warning");
      else if (outcome.status === "denied") stack.push(DENIED_TOAST, "warning");
      else stack.push(`Đã hẹn thông báo thử (ID ${RESERVED_NOTIFICATION_IDS.test}) sau ${TEST_ALERT_DELAY_SECONDS} giây.`, "success");
    } catch {
      stack.push("Không hẹn được thông báo thử trên thiết bị này.", "warning");
    }
  }

  function saveItem(draft: ItemDraft) {
    if (editingItemId) {
      commitItems(items.map((i) => (i.id === editingItemId ? { ...i, ...draft } : i)));
      stack.push("Đã cập nhật mục lịch.", "success");
    } else {
      const slot = nextSlot();
      commitItems([...items, { id: newId(), slotNumber: slot, ...draft }]);
      stack.push(`Đã thêm mục mới (slot #${slot}).`, "success");
    }
    setItemSheetOpen(false);
  }

  /* Three outcomes, one sentence each (§6): it fits, it was already there, or the whole group is refused
     with both numbers named. A refusal never reaches the storage. */
  function applyTemplateFromSheet(key: TemplateKey) {
    const outcome = applyTemplate(items, key);
    setTemplateOpen(false);
    if (outcome.status === "applied") {
      commitItems(outcome.items);
      stack.push(`Đã thêm ${outcome.added} mục, bỏ qua ${outcome.skipped} mục đã có.`, "success");
    } else if (outcome.status === "already-present") {
      stack.push("Mẫu lịch này đã có đầy đủ trong lịch, không thêm mục nào.", "info");
    } else {
      stack.push(`Chỉ còn ${outcome.free}/${MAX_ITEMS} chỗ trống, không đủ áp mẫu ${outcome.needed} mục.`, "warning");
    }
  }

  function saveNote(draft: NoteDraft, id: string | null) {
    if (id) {
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      const edited = reviseNote(target, draft.text);
      commitNotes(notes.map((n) => (n.id === id ? (n.pinned === draft.pinned ? edited : togglePin(edited)) : n)));
      stack.push("Đã cập nhật ghi chú.", "success");
    } else {
      const created = createNote(draft.text);
      if (!created) return;
      commitNotes([draft.pinned ? togglePin(created) : created, ...notes]);
      stack.push("Đã thêm ghi chú.", "success");
    }
  }

  function openItemSheet(id: string | null) {
    /* The ceiling belongs here and not on the save button: a full schedule has no slot left to offer, and a
       sheet that opens only to refuse the save would have the reader type a whole row first. Editing an
       existing row never adds one, so it stays open to the 50th row. */
    if (id === null && !roomForItem(items.length)) {
      stack.push(`Đã đạt giới hạn ${MAX_ITEMS}/${MAX_ITEMS} mục lịch. Hãy xoá bớt trước khi thêm mới.`, "warning");
      return;
    }
    setEditingItemId(id);
    setItemSheetOpen(true);
  }

  return (
    <div className="h-full flex flex-col overflow-hidden relative bg-surface">
      <div className="h-8 px-5 flex items-center justify-between t-meta font-semibold text-on-surface bg-surface shrink-0 select-none z-20">
        <span className="tabular-nums">{clockStamp()}</span>
        <div className="flex items-center gap-1.5 text-on-surface-variant">
          {statusWifi}
          {statusBattery}
        </div>
      </div>

      <main className="flex-1 min-h-0 relative overflow-hidden bg-surface">
        {tab === "schedule" && (
          <section className="h-full flex flex-col">
            <header className="px-4 pt-1.5 pb-2 flex items-center justify-between bg-surface shrink-0">
              <div>
                <h1 className="t-title font-bold text-on-surface">Tempinum</h1>
                <p className="t-body font-medium text-on-surface-variant">{headerDateLine(today)}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void syncAlarms();
                }}
                className="h-9 px-3 rounded-full m3-card flex items-center gap-1.5 t-body font-semibold text-on-surface-variant active:scale-[0.96] transition"
                title="Đồng bộ báo thức"
              >
                <span className="w-2 h-2 rounded-full bg-success" />
                <span>Báo thức</span>
              </button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain app-scroll px-4 pb-24 space-y-3">
              {corruptKey && (
                <div className="rounded-2xl p-3 bg-warning-container text-on-warning-container border border-warning/25">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 shrink-0 text-warning">{Icons.alert}</span>
                    <div className="t-body min-w-0">
                      <div className="font-bold">Dữ liệu lịch có phần bị hỏng</div>
                      <p className="mt-0.5 opacity-90">
                        Đang hiển thị các mục còn đọc được. Dữ liệu gốc vẫn được giữ trên máy và tự
                        động lưu nối lại khi bạn thực hiện thao tác chỉnh sửa.
                        {DEV_INFO && (
                          <code className="block break-all mt-1">khoá: {corruptKey}</code>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {nowItem && <NowCard item={nowItem} nowMin={minuteOfDay(today)} />}

              <div className="-mx-4 px-4">
                <DayTabs
                  counts={DAY_LABELS.map((_, i) => visibleCount(items, i))}
                  selected={day}
                  onSelect={setDay}
                />
              </div>

              <div className="-mx-4 px-4 -mt-1">
                <GroupChips groups={groupCounts} total={visibleItems.length} selected={group} onSelect={setGroup} />
              </div>

              {shownItems.length === 0 ? (
                <div className="rounded-2xl p-6 text-center bg-surface-low border border-dashed border-outline space-y-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-primary-container text-on-primary-container mx-auto flex items-center justify-center">
                    {Icons.calendar}
                  </div>
                  <div className="t-item font-bold text-on-surface">Chưa có lịch cho ngày này</div>
                  <p className="t-body text-on-surface-variant">Thêm mục lịch mới hoặc chọn nhanh thời gian biểu mẫu 12 bloc.</p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button type="button" onClick={() => setTemplateOpen(true)} className="px-3.5 py-2 rounded-full bg-secondary-container text-on-secondary-container t-label font-semibold">
                      Mở mẫu lịch
                    </button>
                    <button type="button" onClick={() => openItemSheet(null)} className="px-3.5 py-2 rounded-full bg-primary text-on-primary t-label font-semibold">
                      Thêm mới
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {shownItems.map((it) => (
                    <ItemRow
                      key={it.id}
                      item={it}
                      groupFilter={group}
                      onToggle={(id) => {
                        const target = items.find((x) => x.id === id);
                        if (!target) return;
                        commitItems(items.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)));
                        stack.push(`Đã ${target.enabled ? "tắt" : "bật"} báo thức: ${target.title}`, target.enabled ? "info" : "success");
                      }}
                      onOpen={openItemSheet}
                    />
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openItemSheet(null)}
              className="absolute bottom-4 right-4 w-14 h-14 rounded-2xl bg-primary text-on-primary shadow-md flex items-center justify-center active:scale-95 transition z-10"
              aria-label="Thêm mục lịch mới"
            >
              {Icons.plus}
            </button>
          </section>
        )}

        {tab === "notes" && (
          <NotesPanel
            notes={notes}
            corruptKey={notesCorruptKey}
            dev={DEV_INFO}
            onSave={saveNote}
            onTogglePin={(id) => commitNotes(notes.map((n) => (n.id === id ? togglePin(n) : n)))}
            onDelete={(id) => {
              commitNotes(notes.filter((n) => n.id !== id));
              stack.push("Đã xoá ghi chú.");
            }}
          />
        )}

        {tab === "pomodoro" && (
          <PomodoroPanel
            {...pomo.view}
            alertId={RESERVED_NOTIFICATION_IDS.pomodoro}
            dev={DEV_INFO}
            onPreset={pomo.setPreset}
            onToggle={pomo.toggle}
            onReset={pomo.reset}
            onSkip={pomo.skip}
          />
        )}

        {tab === "settings" && (
          <SettingsPanel
            themePref={themePref}
            exportPreview={exportPreview}
            dev={DEV_INFO}
            onTheme={(pref, origin) => {
              /* A press is the only thing that gets remembered: boot reads the key without writing one, so
                 a device nobody configured keeps no theme stored and still follows the system. */
              writeThemePref(localStorage, pref);
              setThemeOrigin(origin);
              setThemePref(pref);
            }}
            onOpenTemplates={() => setTemplateOpen(true)}
            onTestAlarm={() => {
              void testAlarm();
            }}
            onSyncAlarms={() => {
              void syncAlarms();
            }}
            onMockImport={() => stack.push("Chức năng nhập JSON chưa hoàn tất, dữ liệu trên máy không đổi.", "warning")}
            onCopyExport={() => stack.push("Đã sao chép JSON v4 vào khay nhớ tạm.", "success")}
          />
        )}

        <ToastStack stack={stack} />
      </main>

      <nav className="h-[68px] px-1.5 border-t border-outline-variant flex items-center justify-around shrink-0 z-20 select-none bg-nav" aria-label="Điều hướng chính">
        {NAV.map(([key, label, icon]) => {
          const on = key === tab;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1 transition ${on ? "text-on-surface" : "text-on-surface-variant"}`}
            >
              <span className={`px-4 py-1 rounded-full transition-colors duration-200 flex items-center justify-center ${on ? "bg-primary-container text-on-primary-container" : ""}`}>
                {icon}
              </span>
              <span className="t-meta font-semibold">{label}</span>
            </button>
          );
        })}
      </nav>
      <div className="h-3.5 flex items-center justify-center shrink-0 bg-nav">
        <div className="w-28 h-1 rounded-full bg-on-surface/20" />
      </div>

      <ItemSheet
        open={itemSheetOpen}
        item={editingItem}
        slotNumber={editingItem?.slotNumber ?? nextSlot()}
        defaultDay={day}
        dev={DEV_INFO}
        onClose={() => setItemSheetOpen(false)}
        onSave={saveItem}
        onDelete={() => {
          commitItems(items.filter((i) => i.id !== editingItemId));
          setItemSheetOpen(false);
          stack.push("Đã xoá mục lịch.");
        }}
      />

      <TemplateSheet open={templateOpen} templateKey={templateKey} onKey={setTemplateKey} onClose={() => setTemplateOpen(false)} onApply={applyTemplateFromSheet} />
    </div>
  );
}

function visibleCount(items: Item[], dayIndex: number) {
  return items.filter((x) => x.daysOfWeek.includes(dayIndex)).length;
}

/* The reduced-motion guard is a media query in script, not a @media block in the stylesheet: the
   css cap cannot pay for a rule that only ever suppresses the theme reveal. */
function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
