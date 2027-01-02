import type { Item } from "../types.ts";
import { dayRangeLabel, remindText } from "../time.ts";
import { groupSlotFor, slotClass, slotDotClass } from "../theme.ts";
import { Icons } from "./icons.tsx";

type Props = {
  item: Item;
  groupFilter: string | null;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
};

export function ItemRow({ item, groupFilter, onToggle, onOpen }: Props) {
  const off = !item.enabled;
  const showPill = Boolean(item.group && groupFilter !== item.group);
  const pillSlot = slotClass(groupSlotFor(item.group));
  const dotSlot = slotDotClass(groupSlotFor(item.group));

  return (
    <div
      onClick={() => onOpen(item.id)}
      className={`flex items-center gap-2.5 rounded-2xl pr-3 py-2.5 overflow-hidden cursor-pointer active:scale-[0.99] transition ${
        off ? "bg-surface-low border border-dashed border-outline" : "m3-card"
      }`}
    >
      <div
        className={`self-stretch shrink-0 ${
          off
            ? "w-[6px] border-r-[3px] border-dashed border-outline opacity-55"
            : `w-[4px] rounded-r-full ${slotDotClass(item.colorId)}`
        }`}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span
            className={`text-[11.5px] font-bold tabular-nums ${
              off ? "text-on-surface-disabled" : "text-on-surface-variant"
            }`}
          >
            {item.startTime}–{item.endTime}
          </span>
          {off && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-surface-container text-on-surface-disabled text-[10px] font-semibold">
              {Icons.bellOff}
              Đã tắt
            </span>
          )}
        </div>
        <div
          className={`text-[14px] font-semibold truncate ${
            off ? "text-on-surface-disabled" : "text-on-surface"
          }`}
        >
          {item.title}
        </div>
        <div
          className={`flex items-center flex-wrap gap-1.5 mt-1 text-[11px] ${
            off ? "text-on-surface-disabled" : "text-on-surface-variant"
          }`}
        >
          <span>{dayRangeLabel(item.daysOfWeek)}</span>
          <span>•</span>
          <span>{remindText(item.remindBeforeMinutes)}</span>
          {showPill && (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${pillSlot}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${dotSlot}`} />
              {item.group}
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!off}
        aria-label="Bật/tắt báo thức"
        onClick={(e) => {
          e.stopPropagation();
          onToggle(item.id);
        }}
        className={`m3-switch ${off ? "m3-switch-off" : "m3-switch-on"}`}
      >
        <span className="m3-switch-thumb" />
      </button>
    </div>
  );
}
