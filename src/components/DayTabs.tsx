import { DAY_LABELS } from "../mock.ts";

type Props = {
  counts: number[];
  selected: number;
  onSelect: (day: number) => void;
};

export function DayTabs({ counts, selected, onSelect }: Props) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar edge-fade-x py-0.5 px-1">
      {DAY_LABELS.map((label, idx) => {
        const on = idx === selected;
        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelect(idx)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold tabular-nums transition active:scale-95 ${
              on
                ? "bg-primary text-on-primary shadow-sm"
                : "bg-surface-lowest text-on-surface-variant border border-outline-variant"
            }`}
          >
            {label}{" "}
            <span className={on ? "opacity-90" : "opacity-70"}>{counts[idx] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
