import { groupSlotFor, slotClass, slotDotClass } from "../theme.ts";

type Props = {
  groups: [string, number][];
  total: number;
  selected: string | null;
  onSelect: (group: string | null) => void;
};

export function GroupChips({ groups, total, selected, onSelect }: Props) {
  return (
    /* A week has seven days but a schedule has as many groups as its owner types, so this row cannot be
       made to fit by trimming density: it wraps. A chip you can only reach by panning a strip that shows
       no scrollbar reads as missing, and the count beside its name is the reason to press it. */
    <div className="flex flex-wrap items-center gap-1 py-0.5 px-1">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`shrink-0 px-2 py-1 rounded-full text-[12px] tabular-nums border transition ${
          selected === null
            ? "bg-primary-container text-on-primary-container border-primary/30 font-semibold"
            : "bg-surface-lowest text-on-surface-variant border-outline-variant font-medium"
        }`}
      >
        Tất cả · {total}
      </button>
      {groups.map(([group, count]) => {
        const on = selected === group;
        return (
          <button
            key={group}
            type="button"
            onClick={() => onSelect(on ? null : group)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[12px] tabular-nums border transition ${
              on ? `${slotClass(groupSlotFor(group))} font-semibold` : "bg-surface-lowest text-on-surface-variant border-outline-variant font-medium"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${slotDotClass(groupSlotFor(group))}`}
            />
            <span>
              {group} · {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
