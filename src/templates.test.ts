import { describe, expect, it } from "vitest";
import { LIMITS } from "./store.ts";
import { TEMPLATES, applyTemplate } from "./templates.ts";
import type { Item, TemplateKey } from "./types.ts";

function row(over: Partial<Item> = {}): Item {
  return {
    id: "it-1",
    slotNumber: 1,
    title: "Chạy bộ buổi sáng",
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: "06:00",
    endTime: "06:45",
    remindBeforeMinutes: 5,
    note: "Khởi động kỹ trước khi chạy.",
    enabled: true,
    colorId: 2,
    group: "Sức khỏe",
    ...over,
  };
}

const KEYS: TemplateKey[] = ["student", "worker"];

describe("the two built-in timetables", () => {
  it("are exactly the two the settings screen offers", () => {
    expect(Object.keys(TEMPLATES).sort()).toEqual([...KEYS].sort());
  });

  it("carry twelve blocs each, from before seven in the morning up to before midnight", () => {
    for (const key of KEYS) {
      const blocs = TEMPLATES[key];
      expect(blocs).toHaveLength(12);
      expect(blocs[0].startTime).toBe("05:30");
      expect(blocs[11].endTime < "24:00").toBe(true);
    }
  });

  it("flag five bells on the student side and four on the worker side", () => {
    expect(TEMPLATES.student.filter((b) => b.enabled)).toHaveLength(5);
    expect(TEMPLATES.worker.filter((b) => b.enabled)).toHaveLength(4);
  });

  it("run in order and never overlap the next bloc", () => {
    for (const key of KEYS) {
      const blocs = TEMPLATES[key];
      for (let i = 1; i < blocs.length; i++) {
        expect(blocs[i].startTime >= blocs[i - 1].endTime).toBe(true);
      }
    }
  });

  it("fits inside the limits the store declares, without restating them", () => {
    for (const key of KEYS) {
      for (const bloc of TEMPLATES[key]) {
        expect(bloc.title.length).toBeLessThanOrEqual(LIMITS.title);
        expect(bloc.group.length).toBeLessThanOrEqual(LIMITS.group);
        expect(bloc.colorId).toBeGreaterThanOrEqual(0);
        expect(bloc.colorId).toBeLessThanOrEqual(7);
      }
    }
  });
});

describe("applyTemplate", () => {
  it("appends: nothing is deleted and the old rows keep their slot numbers", () => {
    const existing = [row({ slotNumber: 3 }), row({ id: "it-9", slotNumber: 9 })];
    const result = applyTemplate(existing, "student");

    expect(result).toHaveLength(existing.length + 12);
    expect(result.slice(0, 2)).toEqual(existing);
    expect(result.map((r) => r.slotNumber).slice(0, 2)).toEqual([3, 9]);
  });

  it("hands the new rows the lowest free numbers, zero included", () => {
    const existing = [row({ slotNumber: 1 }), row({ id: "it-2", slotNumber: 2 })];
    const added = applyTemplate(existing, "student").slice(2);

    expect(added.map((r) => r.slotNumber)).toEqual([
      0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
  });

  it("repeats the same rule when both timetables are applied", () => {
    const once = applyTemplate([row({ slotNumber: 1 })], "student");
    const twice = applyTemplate(once, "worker");

    expect(twice).toHaveLength(25);
    expect(new Set(twice.map((r) => r.slotNumber)).size).toBe(25);
    expect(new Set(twice.map((r) => r.id)).size).toBe(25);
    expect(twice.slice(0, 1)).toEqual([row({ slotNumber: 1 })]);
  });

  it("builds a row that repeats on all seven days and says so", () => {
    const bloc = TEMPLATES.worker[0];
    const added = applyTemplate([], "worker")[0];

    expect(added.daysOfWeek).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(added.title).toBe(bloc.title);
    expect(added.startTime).toBe(bloc.startTime);
    expect(added.endTime).toBe(bloc.endTime);
    expect(added.enabled).toBe(bloc.enabled);
    expect(added.colorId).toBe(bloc.colorId);
    expect(added.group).toBe(bloc.group);
  });

  it("leaves the reminder at zero, the same default the edit sheet opens with", () => {
    for (const key of KEYS) {
      for (const added of applyTemplate([], key)) {
        expect(added.remindBeforeMinutes).toBe(0);
        expect(added.note).toBe("");
      }
    }
  });

  it("touches neither the schedule it is handed nor the timetable it reads", () => {
    const existing = [row()];
    const snapshot = structuredClone(existing);
    const blocs = structuredClone(TEMPLATES.student);

    applyTemplate(existing, "student");

    expect(existing).toEqual(snapshot);
    expect(existing).toHaveLength(1);
    expect(TEMPLATES.student).toEqual(blocs);
  });
});
