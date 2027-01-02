import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { ExportFile, Item, Note, TemplateBloc, ThemePreference } from "./types.ts";
import {
  DAY_LABELS,
  DEV_INFO,
  MOCK_CORRUPT_KEY,
  MOCK_DATA_MODE,
  MOCK_ITEMS,
  MOCK_NOTES,
  MOCK_POMODORO,
  MOCK_TOAST,
  clockStamp,
  headerDateLine,
  localDateKey,
  mockPomodoroDays,
  toMin,
} from "./mock.ts";
import { DayTabs } from "./components/DayTabs.tsx";
import { GroupChips } from "./components/GroupChips.tsx";
import { Icons, statusBattery, statusWifi } from "./components/icons.tsx";
import { ItemRow } from "./components/ItemRow.tsx";
import { ItemSheet, type ItemDraft } from "./components/ItemSheet.tsx";
import { NotesPanel, type NoteDraft } from "./components/NotesPanel.tsx";
import { NowCard } from "./components/NowCard.tsx";
import { PomodoroPanel, type PomoPhase } from "./components/PomodoroPanel.tsx";
import { SettingsPanel } from "./components/SettingsPanel.tsx";
import { TemplateSheet } from "./components/TemplateSheet.tsx";
import { ToastStack, type Toast, type ToastTone } from "./components/ToastStack.tsx";

type TabKey = "schedule" | "notes" | "pomodoro" | "settings";

const NAV: [TabKey, string, ReactNode][] = [
  ["schedule", "Lịch", Icons.calendar],
  ["notes", "Ghi chú", Icons.note],
  ["pomodoro", "Pomodoro", Icons.timer],
  ["settings", "Cài đặt", Icons.settings],
];

export default function App() {
  const today = new Date();
  const [tab, setTab] = useState<TabKey>("schedule");
  const [themePref, setThemePref] = useState<ThemePreference>("light");
  const [themeOrigin, setThemeOrigin] = useState({ x: 0, y: 0 });
  const [day, setDay] = useState(today.getDay());
  const [group, setGroup] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>(() => MOCK_ITEMS.map((i) => ({ ...i })));
  const [notes, setNotes] = useState<Note[]>(() => MOCK_NOTES.map((n) => ({ ...n })));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateKey, setTemplateKey] = useState<"student" | "worker">("student");
  const [pomo, setPomo] = useState({
    presetMinutes: MOCK_POMODORO.presetMinutes,
    phase: MOCK_POMODORO.phase as PomoPhase,
    running: false,
    remainingSec: MOCK_POMODORO.presetMinutes * 60,
    totalSec: MOCK_POMODORO.presetMinutes * 60,
    endsAt: 0,
    cycle: MOCK_POMODORO.cycle,
    sessions: MOCK_POMODORO.sessions,
    minutes: MOCK_POMODORO.minutes,
  });

  const nextSlot = () => {
    const used = new Set(items.map((i) => i.slotNumber));
    let slot = 1;
    while (used.has(slot)) slot++;
    return slot;
  };

  function push(lines: string | string[], tone: ToastTone = "info") {
    const id = `t-${Math.random().toString(36).slice(2, 7)}`;
    const arr = Array.isArray(lines) ? lines : [lines];
    setToasts((list) => [...list, { id, lines: arr, tone }].slice(-MOCK_TOAST.max));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), MOCK_TOAST.ttlMs);
  }

  const visibleItems = useMemo(() => {
    if (MOCK_DATA_MODE === "empty") return [];
    const all = MOCK_DATA_MODE === "corrupt" ? items.slice(0, 3) : items;
    return all
      .filter((it) => it.daysOfWeek.includes(day))
      .sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
  }, [items, day]);

  const shownItems = group ? visibleItems.filter((it) => it.group === group) : visibleItems;
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of visibleItems) if (it.group) counts.set(it.group, (counts.get(it.group) ?? 0) + 1);
    if (group && !counts.has(group)) counts.set(group, 0);
    return [...counts.entries()];
  }, [visibleItems, group]);

  const editingItem = editingItemId ? items.find((i) => i.id === editingItemId) ?? null : null;
  const nowItem = visibleItems.find((i) => i.enabled) ?? visibleItems[0];

  const pomoBars = useMemo(() => {
    const days = mockPomodoroDays();
    const keys = Object.keys(days).sort();
    return keys.map((k, i) => {
      const d = new Date(`${k}T00:00:00`);
      return { label: DAY_LABELS[d.getDay()], minutes: days[k].minutes, today: i === keys.length - 1 };
    });
  }, []);

  const exportPreview: ExportFile = useMemo(() => {
    const key = localDateKey(new Date());
    return {
      app: "tempinum",
      version: 4,
      items: items.slice(0, 2),
      notes: notes.slice(0, 1),
      pomodoro: { days: { [key]: { sessions: pomo.sessions, minutes: pomo.minutes } } },
    };
  }, [items, notes, pomo.sessions, pomo.minutes]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--vt-x", `${themeOrigin.x}px`);
    root.style.setProperty("--vt-y", `${themeOrigin.y}px`);
    const animatable = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!animatable.startViewTransition || prefersReducedMotion()) {
      root.setAttribute("data-theme", themePref);
      return;
    }
    animatable.startViewTransition(() => root.setAttribute("data-theme", themePref));
  }, [themePref, themeOrigin]);

  useEffect(() => {
    if (!pomo.running) return;
    const id = setInterval(() => {
      setPomo((p) => {
        if (!p.running) return p;
        const left = Math.ceil((p.endsAt - Date.now()) / 1000);
        if (left > 0) return left === p.remainingSec ? p : { ...p, remainingSec: left };
        return { ...advance(p), running: false, endsAt: 0 };
      });
    }, 250);
    return () => clearInterval(id);
  }, [pomo.running]);

  function advance(p: typeof pomo): typeof pomo {
    if (p.phase === "focus") {
      const cycle = (p.cycle % 4) + 1;
      const phase: PomoPhase = cycle === 4 ? "long" : "short";
      const minutes = phase === "long" ? 15 : 5;
      return {
        ...p,
        cycle,
        phase,
        sessions: p.sessions + 1,
        minutes: p.minutes + p.presetMinutes,
        remainingSec: minutes * 60,
        totalSec: minutes * 60,
      };
    }
    return { ...p, phase: "focus", remainingSec: p.presetMinutes * 60, totalSec: p.presetMinutes * 60 };
  }

  function saveItem(draft: ItemDraft) {
    if (editingItemId) {
      setItems((list) => list.map((i) => (i.id === editingItemId ? { ...i, ...draft } : i)));
      push("Đã cập nhật mục lịch.", "success");
    } else {
      const slot = nextSlot();
      setItems((list) => [...list, { id: `it-${Date.now()}`, slotNumber: slot, ...draft }]);
      push(`Đã thêm mục mới (slot #${slot}).`, "success");
    }
    setItemSheetOpen(false);
  }

  function applyTemplate(blocks: TemplateBloc[]) {
    const used = new Set(items.map((i) => i.slotNumber));
    let alerts = 0;
    const added: Item[] = [];
    for (const b of blocks) {
      let slot = 1;
      while (used.has(slot)) slot++;
      used.add(slot);
      if (b.enabled) alerts++;
      added.push({
        id: `tpl-${slot}-${Date.now()}`,
        slotNumber: slot,
        title: b.title,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startTime: b.startTime,
        endTime: b.endTime,
        remindBeforeMinutes: 0,
        note: "Nối thêm từ mẫu.",
        enabled: b.enabled,
        colorId: b.colorId,
        group: b.group,
      });
    }
    setItems((list) => [...list, ...added]);
    setTemplateOpen(false);
    push(`Đã nối thêm ${blocks.length} bloc (${alerts} báo thức), giữ nguyên slot cũ.`, "success");
  }

  function saveNote(draft: NoteDraft, id: string | null) {
    const now = Date.now();
    if (id) {
      setNotes((list) => list.map((n) => (n.id === id ? { ...n, ...draft, updatedAt: now } : n)));
      push("Đã cập nhật ghi chú.", "success");
    } else {
      setNotes((list) => [{ id: `n-${now}`, text: draft.text, createdAt: now, updatedAt: now, pinned: draft.pinned }, ...list]);
      push("Đã thêm ghi chú.", "success");
    }
  }

  function openItemSheet(id: string | null) {
    setEditingItemId(id);
    setItemSheetOpen(true);
  }

  return (
    <div className="h-full flex flex-col overflow-hidden relative bg-surface">
      <div className="h-8 px-5 flex items-center justify-between text-[11px] font-semibold text-on-surface bg-surface shrink-0 select-none z-20">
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
                <h1 className="text-[21px] font-bold tracking-tight text-on-surface leading-tight">Tempinum</h1>
                <p className="text-[12px] font-medium text-on-surface-variant">{headerDateLine(today)}</p>
              </div>
              <button
                type="button"
                onClick={() => push("Đã đồng bộ bằng diff: lịch nhắc đang khớp.")}
                className="h-9 px-3 rounded-full m3-card flex items-center gap-1.5 text-[11.5px] font-semibold text-on-surface-variant active:scale-[0.96] transition"
                title="Đồng bộ báo thức"
              >
                <span className="w-2 h-2 rounded-full bg-success" />
                <span>Báo thức</span>
              </button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain app-scroll px-4 pb-24 space-y-3">
              {MOCK_DATA_MODE === "corrupt" && (
                <div className="rounded-2xl p-3 bg-warning-container text-on-warning-container border border-warning/25">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 shrink-0 text-warning">{Icons.alert}</span>
                    <div className="text-[11.5px] leading-relaxed min-w-0">
                      <div className="font-bold">Dữ liệu lịch có phần bị hỏng</div>
                      <p className="mt-0.5 opacity-90">
                        Đang hiển thị các mục còn đọc được. Dữ liệu gốc vẫn được giữ trên máy và tự
                        động lưu nối lại khi bạn thực hiện thao tác chỉnh sửa.
                        {DEV_INFO && (
                          <code className="block break-all mt-1">khoá: {MOCK_CORRUPT_KEY}</code>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {nowItem && <NowCard item={nowItem} />}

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
                  <div className="text-sm font-bold text-on-surface">Chưa có lịch cho ngày này</div>
                  <p className="text-[12px] text-on-surface-variant">Thêm mục lịch mới hoặc chọn nhanh thời gian biểu mẫu 12 bloc.</p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button type="button" onClick={() => setTemplateOpen(true)} className="px-3.5 py-2 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold">
                      Mở mẫu lịch
                    </button>
                    <button type="button" onClick={() => openItemSheet(null)} className="px-3.5 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold">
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
                        setItems((list) => list.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)));
                        push(`Đã ${target.enabled ? "tắt" : "bật"} báo thức: ${target.title}`, target.enabled ? "info" : "success");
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
            onSave={saveNote}
            onTogglePin={(id) => setNotes((list) => list.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)))}
            onDelete={(id) => {
              setNotes((list) => list.filter((n) => n.id !== id));
              push("Đã xoá ghi chú.");
            }}
          />
        )}

        {tab === "pomodoro" && (
          <PomodoroPanel
            presetMinutes={pomo.presetMinutes}
            phase={pomo.phase}
            running={pomo.running}
            remainingSec={pomo.remainingSec}
            totalSec={pomo.totalSec}
            cycle={pomo.cycle}
            sessions={pomo.sessions}
            minutes={pomo.minutes}
            bars={pomoBars}
            alertId={MOCK_POMODORO.alertId}
            onPreset={(m) => setPomo((p) => ({ ...p, presetMinutes: m, phase: "focus", running: false, remainingSec: m * 60, totalSec: m * 60, endsAt: 0 }))}
            onToggle={() =>
              setPomo((p) =>
                p.running
                  ? { ...p, running: false, endsAt: 0 }
                  : { ...p, running: true, endsAt: Date.now() + p.remainingSec * 1000 },
              )
            }
            onReset={() => setPomo((p) => ({ ...p, running: false, phase: "focus", remainingSec: p.presetMinutes * 60, totalSec: p.presetMinutes * 60, endsAt: 0 }))}
            onSkip={() => setPomo((p) => ({ ...advance(p), running: false, endsAt: 0 }))}
          />
        )}

        {tab === "settings" && (
          <SettingsPanel
            themePref={themePref}
            exportPreview={exportPreview}
            onTheme={(pref, origin) => {
              setThemeOrigin(origin);
              setThemePref(pref);
            }}
            onOpenTemplates={() => setTemplateOpen(true)}
            onTestAlarm={() => push(`Đã hẹn thông báo thử (ID 999) sau 5 giây.`)}
            onSyncAlarms={() => push("Đồng bộ lại báo thức bằng diff thành công.", "success")}
            onMockImport={() => push("Nhập JSON: khôi phục lịch & ghi chú, giữ nguyên thống kê Pomodoro trên máy.", "warning")}
            onCopyExport={() => push("Đã sao chép JSON v4 vào khay nhớ tạm.", "success")}
          />
        )}

        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((list) => list.filter((t) => t.id !== id))} />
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
              <span className="text-[11px] font-semibold">{label}</span>
            </button>
          );
        })}
      </nav>
      <div className="h-3.5 flex items-center justify-center shrink-0 bg-nav">
        <div className="w-28 h-1 rounded-full bg-on-surface/20" />
      </div>

      <span className="mock-flag">MÔ PHỎNG</span>

      <ItemSheet
        open={itemSheetOpen}
        item={editingItem}
        slotNumber={editingItem?.slotNumber ?? nextSlot()}
        defaultDay={day}
        onClose={() => setItemSheetOpen(false)}
        onSave={saveItem}
        onDelete={() => {
          setItems((list) => list.filter((i) => i.id !== editingItemId));
          setItemSheetOpen(false);
          push("Đã xoá mục lịch.");
        }}
      />

      <TemplateSheet open={templateOpen} templateKey={templateKey} onKey={setTemplateKey} onClose={() => setTemplateOpen(false)} onApply={applyTemplate} />
    </div>
  );
}

function visibleCount(items: Item[], dayIndex: number) {
  if (MOCK_DATA_MODE === "empty") return 0;
  const all = MOCK_DATA_MODE === "corrupt" ? items.slice(0, 3) : items;
  return all.filter((x) => x.daysOfWeek.includes(dayIndex)).length;
}

/* The reduced-motion guard is a media query in script, not a @media block in the stylesheet: the
   css cap cannot pay for a rule that only ever suppresses the theme reveal. */
function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
