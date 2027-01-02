import type { PomodoroPhase } from "../types.ts";
import { FOCUS_PRESETS } from "../pomodoro.ts";
import { Icons } from "./icons.tsx";

type Props = {
  presetMinutes: number;
  phase: PomodoroPhase;
  running: boolean;
  remainingSec: number;
  totalSec: number;
  cycle: number;
  sessions: number;
  minutes: number;
  bars: { label: string; minutes: number; today: boolean }[];
  alertId: number;
  dev: boolean;
  onPreset: (minutes: number) => void;
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
};

const RING_C = 2 * Math.PI * 108;

const PHASE: Record<PomodoroPhase, { label: string; badge: string; arc: string }> = {
  focus: { label: "Tập trung", badge: "bg-primary-container text-on-primary-container", arc: "stroke-primary" },
  short: { label: "Nghỉ ngắn 5p", badge: "bg-secondary-container text-on-secondary-container", arc: "stroke-secondary" },
  long: { label: "Nghỉ dài 15p", badge: "bg-tertiary-container text-on-tertiary-container", arc: "stroke-tertiary" },
};

export function PomodoroPanel(props: Props) {
  const meta = PHASE[props.phase];
  const mm = String(Math.floor(props.remainingSec / 60)).padStart(2, "0");
  const ss = String(props.remainingSec % 60).padStart(2, "0");
  const pct = props.totalSec > 0 ? 1 - props.remainingSec / props.totalSec : 0;

  return (
    <section className="h-full flex flex-col">
      <header className="px-4 pt-1.5 pb-2 flex items-center justify-between bg-surface shrink-0">
        <div>
          <h1 className="text-[21px] font-bold tracking-tight text-on-surface leading-tight">Pomodoro</h1>
          <p className="text-[12px] text-on-surface-variant">Theo giờ thiết bị · Wall-clock</p>
        </div>
        {props.dev && (
          <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold tabular-nums">
            Alert ID #{props.alertId}
          </span>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain app-scroll px-4 pb-6 flex flex-col items-center gap-4">
        <div className="flex items-center gap-1.5 p-1 rounded-full bg-surface-container">
          {FOCUS_PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => props.onPreset(m)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                m === props.presetMinutes ? "bg-surface-lowest text-primary shadow-sm" : "text-on-surface-variant"
              }`}
            >
              {m} phút
            </button>
          ))}
        </div>

        <div className="relative w-[250px] h-[250px] flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 250 250">
            <circle cx="125" cy="125" r="108" fill="none" className="stroke-surface-high" strokeWidth="13" />
            <circle
              cx="125"
              cy="125"
              r="108"
              fill="none"
              className={`pomo-ring ${meta.arc}`}
              strokeWidth="13"
              strokeLinecap="round"
              strokeDasharray={RING_C}
              strokeDashoffset={RING_C * pct}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className={`px-3 py-0.5 rounded-full text-[11px] font-bold mb-2 ${meta.badge}`}>{meta.label}</span>
            <span className="text-[48px] font-bold tracking-tight text-on-surface tabular-nums leading-none">
              {mm}:{ss}
            </span>
            <div className="flex items-center gap-2 mt-3.5">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < props.cycle ? "bg-primary" : "bg-surface-highest"}`} />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" title="Đặt lại" aria-label="Đặt lại" onClick={props.onReset} className="w-12 h-12 rounded-full m3-card text-on-surface-variant flex items-center justify-center active:scale-95 transition">
            {Icons.reset}
          </button>
          <button type="button" onClick={props.onToggle} className="h-12 px-8 rounded-full bg-primary text-on-primary text-sm font-semibold shadow-sm flex items-center gap-2 active:scale-95 transition">
            {props.running ? Icons.pause : Icons.play}
            <span>{props.running ? "Tạm dừng" : "Bắt đầu"}</span>
          </button>
          <button type="button" title="Chuyển pha" aria-label="Chuyển pha" onClick={props.onSkip} className="w-12 h-12 rounded-full m3-card text-on-surface-variant flex items-center justify-center active:scale-95 transition">
            {Icons.skip}
          </button>
        </div>

        <div className="w-full m3-card rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface">Thống kê trên thiết bị</span>
            <span className="text-[11px] text-on-surface-variant">Lưu 60 ngày gần nhất</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl p-2.5 bg-surface-low border border-outline-variant">
              <div className="text-[11px] text-on-surface-variant">Hôm nay</div>
              <div className="text-[20px] font-bold text-on-surface tabular-nums">
                {props.sessions} <span className="text-xs font-medium text-on-surface-variant">phiên</span>
              </div>
            </div>
            <div className="rounded-xl p-2.5 bg-surface-low border border-outline-variant">
              <div className="text-[11px] text-on-surface-variant">Tổng phút</div>
              <div className="text-[20px] font-bold text-on-surface tabular-nums">
                {props.minutes} <span className="text-xs font-medium text-on-surface-variant">phút</span>
              </div>
            </div>
          </div>
          <div>
            <div className="flex items-end justify-between gap-2 h-14 px-1">
              {props.bars.map((b, i) => (
                <div key={i} className="flex-1 h-full flex items-end">
                  <div
                    className={`w-full rounded-t-lg transition-all ${b.today ? "bg-primary" : "bg-primary-container border border-primary/20"}`}
                    style={{ height: `${Math.max(10, Math.min(100, b.minutes))}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-[10px] font-medium text-on-surface-variant mt-1.5 px-1.5">
              {props.bars.map((b, i) => (
                <span key={i} className={b.today ? "text-primary font-bold" : undefined}>
                  {b.today ? "Nay" : b.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
