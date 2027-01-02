import { describe, expect, it } from "vitest";
import { MAX_ITEMS, LIMITS, validateItem } from "./store.ts";
import { SAMPLE_ITEMS, TEMPLATES, applyTemplate } from "./templates.ts";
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

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Rows that belong to no timetable, used to push a schedule up to its ceiling. */
function fillers(count: number, firstSlot: number): Item[] {
  return Array.from({ length: count }, (_, i) =>
    row({ id: `fill-${firstSlot + i}`, slotNumber: firstSlot + i, title: `Mục tự đặt ${i}` }),
  );
}

function applied(existing: Item[], key: TemplateKey): Item[] {
  const result = applyTemplate(existing, key);
  if (result.status !== "applied") throw new Error(`expected the group to be applied, got ${result.status}`);
  return result.items;
}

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

    expect(result.status).toBe("applied");
    if (result.status !== "applied") return;
    expect(result.items).toHaveLength(existing.length + 12);
    expect(result.items.slice(0, 2)).toEqual(existing);
    expect(result.added).toBe(12);
    expect(result.skipped).toBe(0);
    expect(result.items.map((r) => r.slotNumber).slice(0, 2)).toEqual([3, 9]);
  });

  it("hands the new rows the lowest free numbers, zero included", () => {
    const existing = [row({ slotNumber: 1 }), row({ id: "it-2", slotNumber: 2 })];
    const added = applied(existing, "student").slice(2);

    expect(added.map((r) => r.slotNumber)).toEqual([
      0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
  });

  it("adds only what is new when both timetables are applied", () => {
    const once = applied([], "student");
    const twice = applyTemplate(once, "worker");

    /* The two sheets share exactly one bloc — "Ăn trưa & nghỉ ngơi", 11:30–13:00, every day — so the
       second press brings eleven rows, not twelve. */
    expect(twice.status).toBe("applied");
    if (twice.status !== "applied") return;
    expect(twice.added).toBe(11);
    expect(twice.skipped).toBe(1);
    expect(twice.items).toHaveLength(23);
    expect(new Set(twice.items.map((r) => r.slotNumber)).size).toBe(23);
    expect(new Set(twice.items.map((r) => r.id)).size).toBe(23);
    expect(twice.items.slice(0, 12)).toEqual(once);
  });

  it("changes nothing when the same timetable is pressed a second time", () => {
    const once = applied([], "student");
    const again = applyTemplate(once, "student");

    expect(again.status).toBe("already-present");
    if (again.status === "already-present") expect(again.skipped).toBe(12);
    expect("items" in again).toBe(false);
  });

  it("treats a day list as the same set whatever order it was written in", () => {
    const bloc = TEMPLATES.student[0];
    const existing = [row({ title: bloc.title, startTime: bloc.startTime, endTime: bloc.endTime, daysOfWeek: [6, 5, 4, 3, 2, 1, 0] })];
    const result = applyTemplate(existing, "student");

    expect(result.status).toBe("applied");
    if (result.status !== "applied") return;
    expect(result.added).toBe(11);
    expect(result.skipped).toBe(1);
  });

  it("keeps a bloc that differs in one of the four fields as a new row", () => {
    const bloc = TEMPLATES.student[3];
    const variants = [
      { title: `${bloc.title} (ca trực)` },
      { startTime: "08:00" },
      { endTime: "10:00" },
      { daysOfWeek: [1, 2, 3, 4, 5] },
    ];
    for (const over of variants) {
      const existing = [row({ title: bloc.title, startTime: bloc.startTime, endTime: bloc.endTime, daysOfWeek: [...ALL_DAYS], ...over })];
      const result = applyTemplate(existing, "student");

      expect(result.status).toBe("applied");
      if (result.status !== "applied") return;
      expect(result.added).toBe(12);
      expect(result.skipped).toBe(0);
    }
  });

  it("counts the ceiling on the rows that survived the duplicate filter", () => {
    /* Eleven of the twelve student blocs are already on the device, so three rows of headroom is
       enough for the twelfth. Counting all twelve against 50 - 47 would refuse a group that fits. */
    const eleven = applied([], "student").slice(0, 11);
    const result = applyTemplate([...eleven, ...fillers(36, 11)], "student");

    expect(result.status).toBe("applied");
    if (result.status !== "applied") return;
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(11);
    expect(result.items).toHaveLength(48);
  });

  it("refuses the whole group when the new rows do not fit, naming both numbers", () => {
    /* Eleven of the twelve worker blocs are new here: the two sheets share the midday rest, and the
       schedule is full enough that eleven rows will not fit in five places. */
    const existing = [...applied([], "student"), ...fillers(33, 12)];
    expect(existing).toHaveLength(45);
    const result = applyTemplate(existing, "worker");

    expect(result.status).toBe("no-room");
    if (result.status !== "no-room") return;
    expect(result.free).toBe(5);
    expect(result.needed).toBe(11);
    expect("items" in result).toBe(false);
  });

  it("fills the last row of the schedule exactly", () => {
    expect(applied(fillers(38, 0), "student")).toHaveLength(MAX_ITEMS);

    const oneRowTooMany = applyTemplate(fillers(39, 0), "student");
    expect(oneRowTooMany.status).toBe("no-room");
    if (oneRowTooMany.status !== "no-room") return;
    expect(oneRowTooMany.free).toBe(11);
    expect(oneRowTooMany.needed).toBe(12);
  });

  it("builds a row that repeats on all seven days and says so", () => {
    const bloc = TEMPLATES.worker[0];
    const added = applied([], "worker")[0];

    expect(added.daysOfWeek).toEqual([...ALL_DAYS]);
    expect(added.title).toBe(bloc.title);
    expect(added.startTime).toBe(bloc.startTime);
    expect(added.endTime).toBe(bloc.endTime);
    expect(added.enabled).toBe(bloc.enabled);
    expect(added.colorId).toBe(bloc.colorId);
    expect(added.group).toBe(bloc.group);
  });

  it("leaves the reminder at zero, the same default the edit sheet opens with", () => {
    for (const key of KEYS) {
      for (const added of applied([], key)) {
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

describe("the eight rows a fresh device is seeded with", () => {
  it("are rows the store itself accepts", () => {
    for (const item of SAMPLE_ITEMS) {
      expect(validateItem(item)).toEqual(item);
    }
  });

  it("hold one slot number each, inside the range the ceiling allows", () => {
    const slots = SAMPLE_ITEMS.map((i) => i.slotNumber);
    expect(new Set(slots).size).toBe(SAMPLE_ITEMS.length);
    for (const slot of slots) {
      expect(slot).toBeGreaterThanOrEqual(0);
      expect(slot).toBeLessThanOrEqual(MAX_ITEMS - 1);
    }
  });

  it("fit the row ceiling the template apply has to respect", () => {
    expect(SAMPLE_ITEMS.length).toBeLessThan(MAX_ITEMS);
  });
});
