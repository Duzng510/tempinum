import { MOCK_TOAST } from "../mock.ts";

export type ToastTone = "info" | "success" | "warning";

export type Toast = { id: string; lines: string[]; tone: ToastTone };

const BADGE: Record<ToastTone, string> = {
  info: "bg-primary-container text-on-primary-container",
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
};

const MARK: Record<ToastTone, string> = { info: "i", success: "✓", warning: "!" };

/** Drag-to-dismiss and hold-to-pause arrive with the gesture hook; the ttl bar runs off the same constant. */
export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  return (
    <div
      className="absolute bottom-3 left-3 right-3 z-30 flex flex-col-reverse gap-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.slice(-MOCK_TOAST.max).map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onDismiss(t.id)}
          className="toast-enter pointer-events-auto relative w-full text-left rounded-2xl px-3.5 py-2.5 shadow-lg border border-outline-variant flex items-start gap-2.5 overflow-hidden select-none touch-pan-y"
        >
          <span
            className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${BADGE[t.tone]}`}
          >
            {MARK[t.tone]}
          </span>
          <div className="text-[12px] font-medium text-on-surface min-w-0 flex-1">
            {t.lines.slice(0, 3).map((line, i) => (
              <div key={i} className="leading-snug">
                {line}
              </div>
            ))}
            {t.lines.length > 3 && (
              <div className="text-[11px] font-semibold text-on-surface-variant mt-0.5">
                và {t.lines.length - 3} nữa.
              </div>
            )}
          </div>
          <div
            className="absolute bottom-0 left-0 h-[3px] w-full bg-primary/50"
            style={{
              transformOrigin: "left",
              animation: `toastCountdown ${MOCK_TOAST.ttlMs}ms linear forwards`,
            }}
          />
        </button>
      ))}
    </div>
  );
}
