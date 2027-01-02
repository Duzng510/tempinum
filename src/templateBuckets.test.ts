import { describe, expect, it } from "vitest";
import { DAY_PARTS, placeBlocs } from "./templateBuckets.ts";
import { TEMPLATES } from "./templates.ts";
import type { TemplateBloc } from "./types.ts";

function bloc(over: Partial<TemplateBloc> = {}): TemplateBloc {
  return {
    title: "Học trên lớp",
    startTime: "07:30",
    endTime: "11:30",
    enabled: true,
    colorId: 0,
    group: "Học tập",
    ...over,
  };
}

const kinds = (blocs: TemplateBloc[]) => placeBlocs(blocs).map((p) => p.rows.map((r) => r.kind));

describe("the four day parts", () => {
  it("cut the day at the hours the preview prints", () => {
    expect(DAY_PARTS.map((p) => [p.startMin, p.endMin])).toEqual([
      [0, 660],
      [660, 840],
      [840, 1080],
      [1080, 1440],
    ]);
    expect(DAY_PARTS.map((p) => p.label)).toEqual([
      "Sáng (< 11:00)",
      "Trưa (11:00–13:59)",
      "Chiều (14:00–17:59)",
      "Tối (≥ 18:00)",
    ]);
  });

  it("give any hour of the day one home", () => {
    for (const minutes of [0, 659, 660, 839, 840, 1079, 1080, 1439]) {
      const clock = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      const starts = placeBlocs([bloc({ startTime: clock, endTime: clock })])
        .filter((p) => p.rows.some((r) => r.kind === "start"));

      expect(starts).toHaveLength(1);
    }
  });
});

describe("the [start, end) boundary", () => {
  it("puts a bloc that begins on a boundary in the later part", () => {
    const rows = placeBlocs([bloc({ startTime: "11:00", endTime: "12:00" })]);
    expect(rows[0].rows).toHaveLength(0);
    expect(rows[1].rows.map((r) => r.kind)).toEqual(["start"]);
  });

  it("keeps a bloc that ends exactly on a boundary in the earlier part, with no repeat line", () => {
    expect(kinds([bloc({ startTime: "10:00", endTime: "11:00" })])).toEqual([["start"], [], [], []]);
  });

  it("repeats a bloc that crosses a boundary below the part it started in", () => {
    const rows = placeBlocs([bloc({ startTime: "10:00", endTime: "11:30" })]);
    expect(rows.map((p) => p.rows.map((r) => r.kind))).toEqual([["start"], ["continuation"], [], []]);
    expect(rows[1].rows[0].bloc).toBe(rows[0].rows[0].bloc);
    expect(rows[1].rows[0].bloc.endTime).toBe("11:30");
  });

  it("repeats once per boundary crossed", () => {
    expect(kinds([bloc({ startTime: "10:00", endTime: "14:30" })])).toEqual([
      ["start"],
      ["continuation"],
      ["continuation"],
      [],
    ]);
  });

  it("leaves the last part open to the end of the day", () => {
    expect(kinds([bloc({ startTime: "22:45", endTime: "23:30" })])).toEqual([[], [], [], ["start"]]);
  });
});

describe("the preview stays a preview", () => {
  it("hands back every bloc exactly once as a row of its own", () => {
    const input = [bloc(), bloc({ title: "Ăn trưa", startTime: "11:30", endTime: "13:00" })];
    const started = placeBlocs(input).flatMap((p) => p.rows.filter((r) => r.kind === "start"));

    expect(started).toHaveLength(input.length);
    started.forEach((r, i) => expect(r.bloc).toBe(input[i]));
  });

  it("adds nothing to an empty list", () => {
    expect(placeBlocs([]).map((p) => p.rows)).toEqual([[], [], [], []]);
  });

  it("groups the student timetable under all four headings", () => {
    const rows = placeBlocs(TEMPLATES.student);

    expect(rows.filter((p) => p.rows.length > 0).map((p) => p.part.label)).toEqual([
      "Sáng (< 11:00)",
      "Trưa (11:00–13:59)",
      "Chiều (14:00–17:59)",
      "Tối (≥ 18:00)",
    ]);
    expect(rows.flatMap((p) => p.rows.filter((r) => r.kind === "start"))).toHaveLength(12);
    expect(
      rows[1].rows.some((r) => r.kind === "continuation" && r.bloc.endTime === "11:30"),
    ).toBe(true);
  });
});
