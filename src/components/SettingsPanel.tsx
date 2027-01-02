import { useState } from "react";
import type { ExportFile, ThemePreference } from "../types.ts";
import { ALERT_CHANNEL_ID, TEST_ALERT_DELAY_SECONDS } from "../notifications.ts";
import { Icons } from "./icons.tsx";

type Props = {
  themePref: ThemePreference;
  exportPreview: ExportFile;
  dev: boolean;
  onTheme: (pref: ThemePreference, origin: { x: number; y: number }) => void;
  onOpenTemplates: () => void;
  onTestAlarm: () => void;
  onSyncAlarms: () => void;
  onMockImport: () => void;
  onCopyExport: () => void;
};

const THEMES: [ThemePreference, string][] = [
  ["auto", "Tự động"],
  ["light", "Sáng"],
  ["dark", "Tối"],
];

/* A keyboard activation or a scripted click carries coordinates 0,0, which would start the reveal in
   the corner of the screen; for those the circle comes from the button the user actually pressed. */
function revealOrigin(el: HTMLButtonElement, e: { detail: number; clientX: number; clientY: number }) {
  if (e.detail === 0) {
    const box = el.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }
  return { x: e.clientX, y: e.clientY };
}

export function SettingsPanel({ themePref, exportPreview, dev, onTheme, onOpenTemplates, onTestAlarm, onSyncAlarms, onMockImport, onCopyExport }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <section className="h-full flex flex-col">
      <header className="px-4 pt-1.5 pb-2 bg-surface shrink-0">
        <h1 className="text-[21px] font-bold tracking-tight text-on-surface leading-tight">Cài đặt</h1>
        <p className="text-[12px] text-on-surface-variant">Giao diện, báo thức &amp; sao lưu tệp</p>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain app-scroll px-4 pb-6 space-y-3">
        <div className="m3-card rounded-2xl p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-on-surface">Giao diện</div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-container">
            {THEMES.map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={(e) => onTheme(value, revealOrigin(e.currentTarget, e))}
                className={`py-2 rounded-lg text-xs font-semibold transition ${
                  value === themePref ? "bg-surface-lowest text-primary shadow-sm" : "text-on-surface-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-on-surface-variant">
            Chỉ lưu trên máy, không đồng bộ cloud.
            {dev && (
              <>
                {" "}Khoá <code className="font-semibold">tempinum:v1:theme</code>.
              </>
            )}
          </p>
        </div>

        <div className="m3-card rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface">Báo thức &amp; thông báo</span>
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant">{ALERT_CHANNEL_ID}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onTestAlarm} className="py-2.5 px-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-semibold active:scale-[0.98] transition">
              Test sau {TEST_ALERT_DELAY_SECONDS} giây
            </button>
            <button type="button" onClick={onSyncAlarms} className="py-2.5 px-2 rounded-xl bg-surface-container text-on-surface text-xs font-semibold active:scale-[0.98] transition">
              Đồng bộ lại
            </button>
          </div>
        </div>

        <div className="m3-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-on-surface">Thời gian biểu mẫu</div>
            <div className="text-[11px] text-on-surface-variant">Sinh viên &amp; Người đi làm (12 bloc)</div>
          </div>
          <button type="button" onClick={onOpenTemplates} className="px-3.5 py-2 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold shrink-0 active:scale-[0.97] transition">
            Chọn lịch mẫu
          </button>
        </div>

        <div className="m3-card rounded-2xl p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-on-surface">Sao lưu thủ công JSON (version: 4)</div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setSheetOpen(true)} className="py-2.5 rounded-xl bg-surface-container text-on-surface text-xs font-semibold active:scale-[0.98] transition">
              Xuất JSON
            </button>
            <button type="button" onClick={onMockImport} className="py-2.5 rounded-xl bg-surface-container text-on-surface text-xs font-semibold active:scale-[0.98] transition">
              Nhập JSON
            </button>
          </div>
        </div>

        <div className="m3-card rounded-2xl p-3.5 space-y-2">
          <div className="text-xs font-bold text-on-surface">Danh sách kiểm tra trên Android</div>
          <div className="space-y-1.5 text-[11.5px] text-on-surface-variant">
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-success-container text-on-success-container flex items-center justify-center text-[10px] font-bold">✓</span>
              <span>Pin → <strong className="text-on-surface font-medium">Không hạn chế</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-success-container text-on-success-container flex items-center justify-center text-[10px] font-bold">✓</span>
              <span>Quyền thông báo &amp; kênh <code className="font-semibold">{ALERT_CHANNEL_ID}</code></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center text-[10px] font-bold">!</span>
              <span>Báo thức chính xác (chưa đo trên thiết bị thật)</span>
            </div>
          </div>
        </div>
      </div>

      <div className={`sheet-backdrop fixed inset-0 z-40 bg-black/40 flex flex-col justify-end ${sheetOpen ? "open" : ""}`}>
        <div className="sheet-panel rounded-t-[28px] max-h-[82%] flex flex-col border-t border-outline-variant shadow-2xl">
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-9 h-1 rounded-full bg-surface-highest" />
          </div>
          <div className="px-5 pb-2 flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-bold text-on-surface">Xem trước JSON (version: 4)</h2>
              <p className="text-[11px] text-on-surface-variant">Bắt buộc có "app": "tempinum" &amp; không kèm pomodoro.session</p>
            </div>
            <button type="button" onClick={() => setSheetOpen(false)} className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center">
              {Icons.close}
            </button>
          </div>
          <div className="px-5 pb-5 overflow-y-auto app-scroll space-y-3">
            <pre className="rounded-2xl p-3 bg-surface-low border border-outline-variant text-[10.5px] text-on-surface overflow-x-auto leading-relaxed">
              {JSON.stringify(exportPreview, null, 2)}
            </pre>
            <button type="button" onClick={onCopyExport} className="w-full py-2.5 rounded-full bg-primary text-on-primary text-xs font-semibold">
              Sao chép JSON
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
