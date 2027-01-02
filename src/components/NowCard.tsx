import type { Item } from "../types.ts";
import { toMin } from "../time.ts";
import { groupSlotFor, slotClass, slotDotClass } from "../theme.ts";

/* `nowMin` arrives from the caller rather than from a fresh Date here: the card is only ever shown for the
   row `runningItem` picked with the same instant, and one clock for both keeps the bar and the headline from
   disagreeing about which minute it is. */
type Props = { item: Item; nowMin: number };

export function NowCard({ item, nowMin }: Props) {
  const start = toMin(item.startTime);
  const end = toMin(item.endTime);
  const elapsed = (nowMin - start) / (end - start);
  return (
    <div className="now-card rounded-2xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-wider uppercase text-primary">
          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          Đang diễn ra
        </span>
        <span className="text-[12px] font-semibold tabular-nums text-on-primary-container">
          {item.startTime}–{item.endTime}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="text-[15px] font-bold text-on-surface truncate min-w-0">{item.title}</div>
        {item.group && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 border ${slotClass(groupSlotFor(item.group))}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${slotDotClass(groupSlotFor(item.group))}`} />
            {item.group}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <div className="h-1.5 rounded-full overflow-hidden bg-surface-high">
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(elapsed * 100)}%` }} />
        </div>
        <div className="text-[11px] text-on-surface-variant tabular-nums">Còn lại khoảng {end - nowMin} phút</div>
      </div>
    </div>
  );
}
