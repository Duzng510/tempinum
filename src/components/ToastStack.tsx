import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { TTL_MS, beginDrag, endDrag, fadeOpacity, moveDrag, type Drag } from "../toastDrag.ts";
import type { Toasts, ToastTone, ToastView } from "../useToasts.ts";

const BADGE: Record<ToastTone, string> = {
  info: "bg-primary-container text-on-primary-container",
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
};

const MARK: Record<ToastTone, string> = { info: "i", success: "✓", warning: "!" };

/** The card follows the finger one-to-one and the countdown stops under it, so a held card must not be
    eased while the finger moves it. `touch-pan-y` keeps a vertical scroll out of the gesture. */
function ToastCard({ card, stack }: { card: ToastView; stack: Toasts }) {
  const box = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  const swallow = useRef(false);

  const measuredWidth = () => box.current?.offsetWidth ?? 0;

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    const el = box.current;
    if (!el) return;
    el.setPointerCapture(event.pointerId);
    el.dataset.dragging = "true";
    drag.current = beginDrag(event.clientX, Date.now());
    swallow.current = false;
    stack.hold(card.id);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag.current) return;
    const moved = moveDrag(drag.current, event.clientX);
    drag.current = moved;
    shift(moved.dx, fadeOpacity(moved.dx, measuredWidth()));
  }

  /** The two numbers the card is drawn with. The offset goes to the stylesheet as a variable because the
      property name it belongs to is a utility word Tailwind would otherwise compile out of this file. */
  function shift(dx: number, fade: number) {
    const el = box.current;
    if (!el) return;
    el.style.setProperty("--toast-shift", `${dx}px`);
    el.style.opacity = String(fade);
  }

  function endPointerDrag(cancelled: boolean) {
    const open = drag.current;
    drag.current = null;
    if (!open) return;
    swallow.current = open.blockClick;
    const verdict = endDrag(open, { width: measuredWidth(), now: Date.now(), cancelled });
    const el = box.current;
    if (el) {
      delete el.dataset.dragging;
      shift(0, 1);
    }
    if (verdict.action === "dismiss") stack.dismiss(card.id);
    else stack.release(card.id);
  }

  function onClick(event: ReactMouseEvent<HTMLButtonElement>) {
    if (swallow.current) {
      event.preventDefault();
      swallow.current = false;
      return;
    }
    stack.dismiss(card.id);
  }

  return (
    <button
      ref={box}
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => endPointerDrag(false)}
      onPointerCancel={() => endPointerDrag(true)}
      onLostPointerCapture={() => endPointerDrag(true)}
      className="toast-enter toast-card pointer-events-auto relative w-full text-left rounded-2xl px-3.5 py-2.5 shadow-lg border border-outline-variant flex items-start gap-2.5 overflow-hidden select-none touch-pan-y"
    >
      <span
        className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${BADGE[card.tone]}`}
      >
        {MARK[card.tone]}
      </span>
      <div className="text-[12px] font-medium text-on-surface min-w-0 flex-1">
        {card.lines.slice(0, 3).map((line, i) => (
          <div key={i} className="leading-snug">
            {line}
          </div>
        ))}
        {card.lines.length > 3 && (
          <div className="text-[11px] font-semibold text-on-surface-variant mt-0.5">
            và {card.lines.length - 3} nữa.
          </div>
        )}
      </div>
      <div
        className="absolute bottom-0 left-0 h-[3px] w-full bg-primary/50"
        style={{
          transformOrigin: "left",
          animation: `toastCountdown ${TTL_MS}ms linear forwards`,
          animationPlayState: card.held ? "paused" : "running",
        }}
      />
    </button>
  );
}

/** The stack renders whatever the queue holds; the cap and the countdown belong to `src/useToasts.ts`. */
export function ToastStack({ stack }: { stack: Toasts }) {
  return (
    <div
      className="absolute bottom-3 left-3 right-3 z-30 flex flex-col-reverse gap-2 pointer-events-none"
      aria-live="polite"
    >
      {stack.toasts.map((card) => (
        <ToastCard key={card.id} card={card} stack={stack} />
      ))}
    </div>
  );
}
