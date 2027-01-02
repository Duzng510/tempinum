import { useEffect, useRef } from "react";
import { DAY_LABELS } from "../mock.ts";

/* getDay() indexes, listed Monday first: the array is the week order the schedule shows, while
   every count and selection still travels as the real getDay() number. */
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

type Props = {
  counts: number[];
  selected: number;
  onSelect: (day: number) => void;
};

export function DayTabs({ counts, selected, onSelect }: Props) {
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>(`[data-day="${selected}"]`)
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selected]);

  return (
    /* Seven chips do not fit 390 px, so the strip is a native scroller: a finger pans it sideways
       and overscroll-x-contain stops that pan from taking the page or the pull-to-refresh with it. */
    <div
      ref={strip}
      className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar edge-fade-x py-0.5 px-1"
    >
      {MONDAY_FIRST.map((idx) => {
        const on = idx === selected;
        return (
          <button
            key={idx}
            type="button"
            data-day={idx}
            onClick={() => onSelect(idx)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold tabular-nums transition active:scale-95 ${
              on
                ? "bg-primary text-on-primary shadow-sm"
                : "bg-surface-lowest text-on-surface-variant border border-outline-variant"
            }`}
          >
            {DAY_LABELS[idx]}{" "}
            <span className={on ? "opacity-90" : "opacity-70"}>{counts[idx] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
