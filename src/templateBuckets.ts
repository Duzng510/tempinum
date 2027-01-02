import { toMin } from "./time.ts";
import type { TemplateBloc } from "./types.ts";

/** One of the four day parts the template preview groups blocs under. The labels are the strings the
    sheet prints, so they live here rather than in the component that renders them. */
export type DayPart = { key: string; label: string; startMin: number; endMin: number };

/** A bloc occupies `[start, end)`: the hour it begins at belongs to the part, the hour it ends at does
    not. That single rule is why a bloc finishing at 11:00 is still morning and one starting at 11:00 is
    already noon. */
export const DAY_PARTS: DayPart[] = [
  { key: "sang", label: "Sáng (< 11:00)", startMin: 0, endMin: 11 * 60 },
  { key: "trua", label: "Trưa (11:00–13:59)", startMin: 11 * 60, endMin: 14 * 60 },
  { key: "chieu", label: "Chiều (14:00–17:59)", startMin: 14 * 60, endMin: 18 * 60 },
  { key: "toi", label: "Tối (≥ 18:00)", startMin: 18 * 60, endMin: 24 * 60 },
];

/** `start` is the bloc's own row; `continuation` is the `kéo dài đến` line that repeats a bloc running
    into this part, so a long bloc cannot be read as if it belonged to one part only. */
export type BlocPlacement = { kind: "start" | "continuation"; bloc: TemplateBloc };

export type PartRows = { part: DayPart; rows: BlocPlacement[] };

/** Group a timetable for preview. Nothing here creates an item: a bloc crossing a boundary is still one
    bloc, and the repeat line is the preview admitting that a single row spans two parts of the day. */
export function placeBlocs(blocs: TemplateBloc[]): PartRows[] {
  return DAY_PARTS.map((part) => ({
    part,
    rows: blocs.flatMap((bloc): BlocPlacement[] => {
      const start = toMin(bloc.startTime);
      const end = toMin(bloc.endTime);
      if (start >= part.startMin && start < part.endMin) return [{ kind: "start", bloc }];
      if (start < part.startMin && end > part.startMin) return [{ kind: "continuation", bloc }];
      return [];
    }),
  }));
}
