import { describe, expect, it } from "vitest";
import { TestStorage } from "./testLocalStorage.ts";
import {
  KEYS,
  LIMITS,
  MAX_ALARMS_PER_DAY,
  MAX_ITEMS,
  MAX_SLOT_NUMBER,
  RESERVED_NOTIFICATION_IDS,
  buildExport,
  itemsCorruptKey,
  lowestFree,
  migrateV1Items,
  notificationId,
  parseImport,
  readItems,
  roomForItem,
  seedIfFresh,
  validateItem,
  writeItems,
} from "./store.ts";
import type { Item } from "./types.ts";

function item(over: Partial<Item> = {}): Item {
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

describe("the three limits are declared once", () => {
  it("carries the contract numbers", () => {
    expect(LIMITS).toEqual({ title: 120, note: 500, group: 24 });
  });

  it("rejects a row that breaks any of them", () => {
    expect(validateItem(item({ title: "a".repeat(121) }))).toBeNull();
    expect(validateItem(item({ note: "a".repeat(501) }))).toBeNull();
    expect(validateItem(item({ group: "a".repeat(25) }))).toBeNull();
    expect(validateItem(item({ title: "a".repeat(120) }))?.title).toHaveLength(120);
  });
});

describe("a row has to span time", () => {
  it("refuses a row whose end is not strictly after its start", () => {
    expect(validateItem(item({ startTime: "09:00", endTime: "09:01" }))?.endTime).toBe("09:01");
    expect(validateItem(item({ startTime: "09:00", endTime: "09:00" }))).toBeNull();
    expect(validateItem(item({ startTime: "09:00", endTime: "08:30" }))).toBeNull();
    expect(validateItem(item({ startTime: "22:00", endTime: "06:00" }))).toBeNull();
  });
});

describe("the ceiling a hand-added row reads", () => {
  it("has room up to the last place and none from it", () => {
    expect(roomForItem(0)).toBe(true);
    expect(roomForItem(MAX_ITEMS - 1)).toBe(true);
    expect(roomForItem(MAX_ITEMS)).toBe(false);
    expect(roomForItem(MAX_ITEMS + 1)).toBe(false);
  });

  it("keeps the lowest free number inside the slot range it promises", () => {
    /* The reason the add path needs a ceiling at all: 50 rows numbered 0..49 leave `lowestFree` with 50,
       which is outside the slot contract and arms an alert id no row owns. */
    const packed = Array.from({ length: MAX_ITEMS - 1 }, (_, n) => item({ id: `it-${n}`, slotNumber: n }));
    expect(lowestFree(new Set(packed.map((i) => i.slotNumber)))).toBe(MAX_SLOT_NUMBER);
    expect(roomForItem(packed.length)).toBe(true);
  });
});

describe("the storage keys", () => {
  it("are exactly the ones the README names", () => {
    expect(KEYS).toEqual({
      items: "tempinum:v2:items",
      legacyItems: "tempinum:v1:items",
      notes: "tempinum:v1:notes",
      pomodoro: "tempinum:v1:pomodoro",
      theme: "tempinum:v1:theme",
    });
    expect(itemsCorruptKey(1766985240000)).toBe("tempinum:v2:items:corrupt:1766985240000");
  });
});

describe("corrupt is not empty", () => {
  it("reads a key that was never written as a valid empty schedule", () => {
    const storage = new TestStorage();
    expect(readItems(storage)).toEqual({ status: "empty", items: [] });
    expect(storage.snapshot()).toEqual({});
  });

  it("archives truncated JSON and leaves the live key alone", () => {
    const storage = new TestStorage();
    const broken = '[{"id":"it-1","slotNumber":1,"title":"Cut';
    storage.setItem(KEYS.items, broken);

    const read = readItems(storage, () => 1766985240000);

    expect(read.status).toBe("corrupt");
    expect(read.items).toEqual([]);
    expect(read.archiveKey).toBe("tempinum:v2:items:corrupt:1766985240000");
    expect(storage.getItem(read.archiveKey as string)).toBe(broken);
    expect(storage.getItem(KEYS.items)).toBe(broken);
  });

  it("archives a value that is not an array", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.items, '{"id":"it-1"}');
    const read = readItems(storage, () => 1);
    expect(read.status).toBe("corrupt");
    expect(storage.getItem("tempinum:v2:items:corrupt:1")).toBe('{"id":"it-1"}');
    expect(storage.getItem(KEYS.items)).toBe('{"id":"it-1"}');
  });

  it("keeps the rows that survived a single bad one", () => {
    const storage = new TestStorage();
    storage.setItem(
      KEYS.items,
      JSON.stringify([item(), { id: "it-2", slotNumber: 2, title: "x".repeat(121) }]),
    );

    const read = readItems(storage, () => 7);

    expect(read.status).toBe("corrupt");
    expect(read.items.map((i) => i.id)).toEqual(["it-1"]);
    expect(storage.getItem(KEYS.items)).toContain("it-2");
  });

  it("writes nothing back when a deliberate save follows a corrupt read", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.items, "not json");
    readItems(storage, () => 9);
    writeItems(storage, [item()]);
    expect(readItems(storage).status).toBe("ok");
    expect(storage.getItem("tempinum:v2:items:corrupt:9")).toBe("not json");
  });
});

describe("migration v1 -> v2", () => {
  it("keeps slotNumber and fills the two v2 fields", () => {
    const storage = new TestStorage();
    const v1 = JSON.stringify([
      { id: "it-3", slotNumber: 3, title: "Học tiếng Anh TOEIC", daysOfWeek: [0], startTime: "09:30", endTime: "11:00", remindBeforeMinutes: 0, note: "", enabled: true },
    ]);
    storage.setItem(KEYS.legacyItems, v1);

    const migrated = migrateV1Items(storage, () => 5);

    expect(migrated?.items).toEqual([item({
      id: "it-3", slotNumber: 3, title: "Học tiếng Anh TOEIC", daysOfWeek: [0],
      startTime: "09:30", endTime: "11:00", remindBeforeMinutes: 0, note: "", enabled: true,
      colorId: 0, group: "",
    })]);
    expect(storage.getItem(KEYS.legacyItems)).toBe(v1);
    expect(JSON.parse(storage.getItem(KEYS.items) as string)[0].slotNumber).toBe(3);
  });

  it("does nothing when there is no legacy key", () => {
    const storage = new TestStorage();
    expect(migrateV1Items(storage, () => 5)).toBeNull();
    expect(storage.snapshot()).toEqual({});
  });

  it("does not overwrite a v2 key that already has bytes", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.legacyItems, JSON.stringify([item({ id: "old" })]));
    storage.setItem(KEYS.items, JSON.stringify([item({ id: "live" })]));
    expect(migrateV1Items(storage, () => 5)).toBeNull();
    expect(readItems(storage).items.map((i) => i.id)).toEqual(["live"]);
  });
});

describe("the notification id formula", () => {
  it("is 1000 + slotNumber * 10 + weekday", () => {
    expect(notificationId(0, 0)).toBe(1000);
    expect(notificationId(9, 6)).toBe(1096);
    expect(notificationId(10, 6)).toBe(1106);
  });

  it("can never reach the two reserved ids", () => {
    for (let slot = 0; slot <= 500; slot += 1) {
      for (let weekday = 0; weekday <= 6; weekday += 1) {
        const id = notificationId(slot, weekday);
        expect(RESERVED_NOTIFICATION_IDS).not.toContainEqual(id);
      }
    }
  });

  it("refuses the inputs that would break its no-collision proof", () => {
    expect(validateItem(item({ slotNumber: -1 }))).toBeNull();
    expect(validateItem(item({ slotNumber: 1.5 }))).toBeNull();
    expect(validateItem(item({ daysOfWeek: [7] }))).toBeNull();
    expect(validateItem(item({ daysOfWeek: [-1] }))).toBeNull();
  });
});

describe("export format version 4", () => {
  it("leads with the two metadata keys", () => {
    const file = buildExport({ items: [item()], notes: [] });
    expect(Object.keys(file)).toEqual(["app", "version", "items", "notes"]);
    expect(file.app).toBe("tempinum");
    expect(file.version).toBe(4);
  });

  it("writes pomodoro absent rather than null", () => {
    const quiet = buildExport({ items: [], notes: [] });
    expect("pomodoro" in quiet).toBe(false);
    expect(quiet.pomodoro).toBeUndefined();
  });

  it("keeps a genuinely empty history", () => {
    const file = buildExport({ items: [], notes: [], pomodoro: { days: {} } });
    expect(file.pomodoro).toEqual({ days: {} });
  });
});

describe("import", () => {
  it("refuses a file without the app marker", () => {
    const out = parseImport(JSON.stringify({ version: 4, items: [item()] }));
    expect(out).toEqual({ status: "refused", reason: "missing-app" });
  });

  it("refuses a file whose rows are all broken, because importing it is a wipe", () => {
    const out = parseImport(JSON.stringify({ app: "tempinum", version: 4, items: [{ id: "x" }] }));
    expect(out).toEqual({ status: "refused", reason: "no-valid-rows" });
  });

  it("accepts an empty items block as a cleared schedule", () => {
    const out = parseImport(JSON.stringify({ app: "tempinum", version: 4, items: [], notes: [] }));
    expect(out.status).toBe("ok");
    if (out.status === "ok") expect(out.items).toEqual([]);
  });

  it("tells a missing notes key apart from an intentional empty one", () => {
    const absent = parseImport(JSON.stringify({ app: "tempinum", version: 4, items: [item()] }));
    const emptied = parseImport(JSON.stringify({ app: "tempinum", version: 4, items: [item()], notes: [] }));
    if (absent.status === "ok") expect(absent.notes).toBeNull();
    if (emptied.status === "ok") expect(emptied.notes).toEqual([]);
  });

  it("reissues a duplicate slot and a duplicate id, and counts both", () => {
    const out = parseImport(JSON.stringify({
      app: "tempinum",
      version: 4,
      items: [item({ id: "it-1", slotNumber: 1 }), item({ id: "it-1", slotNumber: 1 })],
      notes: [],
    }));

    expect(out.status).toBe("ok");
    if (out.status === "ok") {
      expect(out.items).toHaveLength(2);
      expect(out.items[1].id).not.toBe("it-1");
      expect(out.items[1].slotNumber).not.toBe(1);
      expect(out.reissuedSlots).toBe(1);
      expect(out.reissuedIds).toBe(1);
    }
  });

  it("reissues a missing slot number", () => {
    const raw = { ...item(), slotNumber: undefined };
    const out = parseImport(JSON.stringify({ app: "tempinum", version: 4, items: [raw], notes: [] }));
    if (out.status !== "ok") throw new Error("expected the file to import");
    expect(out.reissuedSlots).toBe(1);
    expect(out.items[0].slotNumber).toBeGreaterThanOrEqual(0);
  });
});

describe("the slot ceiling", () => {
  it("counts fifty rows whose indices stop at 49", () => {
    expect(MAX_ITEMS).toBe(50);
    expect(MAX_SLOT_NUMBER).toBe(49);
    expect(MAX_SLOT_NUMBER).toBe(MAX_ITEMS - 1);
    expect(notificationId(MAX_SLOT_NUMBER, 6)).toBe(1496);

    for (let slot = 0; slot <= MAX_SLOT_NUMBER; slot++) {
      for (let weekday = 0; weekday <= 6; weekday++) {
        const id = notificationId(slot, weekday);
        expect(id).not.toBe(RESERVED_NOTIFICATION_IDS.test);
        expect(id).not.toBe(RESERVED_NOTIFICATION_IDS.pomodoro);
      }
    }
  });

  it("doubles the row count for the alarms-per-day ceiling", () => {
    expect(MAX_ALARMS_PER_DAY).toBe(100);
    expect(MAX_ALARMS_PER_DAY).toBe(MAX_ITEMS * 2);
  });

  it("keeps the last legal index and reissues the first overflow instead of dropping it", () => {
    const rows = [item({ id: "it-last", slotNumber: MAX_SLOT_NUMBER }), item({ id: "it-over", slotNumber: MAX_ITEMS })];
    const out = parseImport(JSON.stringify({ app: "tempinum", version: 4, items: rows, notes: [] }));
    if (out.status !== "ok") throw new Error("expected the file to import");

    expect(out.items).toHaveLength(2);
    expect(out.items[0].slotNumber).toBe(MAX_SLOT_NUMBER);
    expect(out.items[1].slotNumber).toBeLessThanOrEqual(MAX_SLOT_NUMBER);
    expect(out.items[1].title).toBe(item().title);
    expect(out.reissuedSlots).toBe(1);
  });
});

describe("seeding", () => {
  it("seeds only when neither items key has ever existed", () => {
    const fresh = new TestStorage();
    expect(seedIfFresh(fresh, [item()]).items).toHaveLength(1);

    const seen = new TestStorage();
    seen.setItem(KEYS.items, "[]");
    expect(seedIfFresh(seen, [item()]).items).toEqual([]);

    const legacy = new TestStorage();
    legacy.setItem(KEYS.legacyItems, "[]");
    expect(seedIfFresh(legacy, [item()]).items).toEqual([]);
  });
});
