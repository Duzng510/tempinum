import { useEffect, useRef } from "react";
import { DAY_LABELS, MONDAY_FIRST } from "../mock.ts";

type Props = {
  counts: number[];
  selected: number;
  onSelect: (day: number) => void;
};

export function DayTabs({ counts, selected, onSelect }: Props) {
  const strip = useRef<HTMLDivElement>(null);

  /* Centring can only do something on a viewport where the week does not fit, and writing scrollLeft
     on the strip itself keeps that pass from moving the page scroller that holds it, the way
     scrollIntoView does when its own box has nothing left to scroll. */
  useEffect(() => {
    const el = strip.current;
    const chip = el?.querySelector<HTMLElement>(`[data-day="${selected}"]`);
    if (!el || !chip) return;
    const within = chip.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    el.scrollLeft = within - (el.clientWidth - chip.offsetWidth) / 2;
  }, [selected]);

  return (
    /* The whole week fits 390 px at this density, so no edge fade is drawn over the first and last
       chip. overflow-x-auto with overscroll-x-contain stays for a narrower device, where a finger pans
       the strip without taking the page or the pull-to-refresh gesture along with it. */
    <div
      ref={strip}
      className="flex items-center gap-1 overflow-x-auto overscroll-x-contain no-scrollbar py-0.5 px-1"
    >
      {MONDAY_FIRST.map((idx) => {
        const on = idx === selected;
        return (
          <button
            key={idx}
            type="button"
            data-day={idx}
            onClick={() => onSelect(idx)}
            className={`shrink-0 px-2 py-1.5 rounded-full text-[12px] font-semibold tabular-nums transition active:scale-95 ${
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
