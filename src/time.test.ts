import { describe, expect, it } from "vitest";
import type { Item } from "./types.ts";
import { DAY_LABELS, MONDAY_FIRST, clockStamp, dayRangeLabel, fmtStamp, headerDateLine, minuteOfDay, remindText, runningItem, toMin } from "./time.ts";

const row = (over: Partial<Item> = {}): Item => ({
  id: "it-1",
  slotNumber: 0,
  title: "Mục ca",
  daysOfWeek: [6],
  startTime: "09:00",
  endTime: "10:00",
  remindBeforeMinutes: 0,
  note: "",
  enabled: true,
  colorId: 0,
  group: "",
  ...over,
});

describe("runningItem", () => {
  it("takes a row from its start minute and drops it at the end minute", () => {
    const items = [row()];
    expect(runningItem(items, new Date(2027, 0, 2, 9, 0))?.id).toBe("it-1");
    expect(runningItem(items, new Date(2027, 0, 2, 9, 59))?.id).toBe("it-1");
    expect(runningItem(items, new Date(2027, 0, 2, 8, 59))).toBeNull();
    expect(runningItem(items, new Date(2027, 0, 2, 10, 0))).toBeNull();
  });

  it("says nothing is running in the gap between two rows", () => {
    const items = [row({ id: "a", endTime: "09:30" }), row({ id: "b", startTime: "11:00", endTime: "12:00" })];
    expect(runningItem(items, new Date(2027, 0, 2, 10, 0))).toBeNull();
    expect(runningItem(items, new Date(2027, 0, 2, 11, 30))?.id).toBe("b");
  });

  it("never reads a row that ends before it starts as running", () => {
    const flipped = [row({ startTime: "11:00", endTime: "10:00" })];
    expect(runningItem(flipped, new Date(2027, 0, 2, 10, 30))).toBeNull();
    expect(runningItem(flipped, new Date(2027, 0, 2, 11, 30))).toBeNull();
  });

  it("only reads the rows the clock's own weekday carries", () => {
    const items = [row({ daysOfWeek: [1, 2, 3, 4, 5] })];
    expect(runningItem(items, new Date(2027, 0, 2, 9, 30))).toBeNull();
    expect(runningItem(items, new Date(2027, 0, 4, 9, 30))?.id).toBe("it-1");
  });

  it("keeps a row whose alarm is off, because the card is about the day and not the bell", () => {
    const items = [row({ enabled: false })];
    expect(runningItem(items, new Date(2027, 0, 2, 9, 30))?.id).toBe("it-1");
  });

  it("breaks an overlap toward the row that started first", () => {
    const items = [
      row({ id: "late", startTime: "09:30", endTime: "11:00" }),
      row({ id: "early", startTime: "08:00", endTime: "11:00" }),
    ];
    expect(runningItem(items, new Date(2027, 0, 2, 10, 0))?.id).toBe("early");
  });

  it("answers for an empty schedule without inventing a row", () => {
    expect(runningItem([], new Date(2027, 0, 2, 10, 0))).toBeNull();
  });
});

describe("the clock reader", () => {
  it("turns a 24h label into minutes from midnight", () => {
    expect(toMin("00:00")).toBe(0);
    expect(toMin("05:30")).toBe(330);
    expect(toMin("09:05")).toBe(545);
    expect(toMin("23:59")).toBe(1439);
  });

  it("falls back to the start of the day rather than NaN on junk", () => {
    expect(toMin("")).toBe(0);
    expect(toMin("báo thức")).toBe(0);
    expect(toMin("7:30")).toBe(450);
    expect(toMin("12:75")).toBe(795);
  });
});

describe("the day labels", () => {
  it("are Sunday-first, the order the data contract numbers days in", () => {
    expect(DAY_LABELS).toEqual(["CN", "T2", "T3", "T4", "T5", "T6", "T7"]);
    expect(DAY_LABELS[0]).toBe("CN");
    expect(DAY_LABELS[6]).toBe("T7");
  });
});

describe("dayRangeLabel", () => {
  it("reads a bloc on all seven days as every day", () => {
    expect(dayRangeLabel([0, 1, 2, 3, 4, 5, 6])).toBe("Mỗi ngày");
    expect(dayRangeLabel([6, 5, 4, 3, 2, 1, 0, 0])).toBe("Mỗi ngày");
  });

  it("says a bloc on no day repeats nothing", () => {
    expect(dayRangeLabel([])).toBe("Không lặp");
  });

  it("collapses consecutive days into one span", () => {
    expect(dayRangeLabel([1, 2, 3, 4, 5])).toBe("T2–T6");
    expect(dayRangeLabel([2])).toBe("T3");
    expect(dayRangeLabel([0, 1, 2])).toBe("CN–T3");
  });

  it("joins the weekend across the end of the week", () => {
    expect(dayRangeLabel([5, 6, 0])).toBe("T6–CN");
    expect(dayRangeLabel([6, 0])).toBe("T7–CN");
    expect(dayRangeLabel([4, 5, 6, 0])).toBe("T5–CN");
    expect(dayRangeLabel([5, 6, 0, 1])).toBe("T6–T2");
  });

  it("keeps a gap as a separate run", () => {
    expect(dayRangeLabel([1, 3])).toBe("T2, T4");
    expect(dayRangeLabel([0, 2, 4, 6])).toBe("CN, T3, T5, T7");
    expect(dayRangeLabel([5, 6, 0, 1, 3])).toBe("CN–T2, T4, T6–T7");
  });

  it("is not confused by duplicate or unordered input", () => {
    expect(dayRangeLabel([3, 1, 2, 1])).toBe("T2–T4");
    expect(dayRangeLabel([5, 0, 6])).toBe("T6–CN");
    expect(dayRangeLabel([0, 6])).toBe("T7–CN");
  });
});

describe("remindText", () => {
  it("reads a zero-minute reminder as on time", () => {
    expect(remindText(0)).toBe("Đúng giờ");
    expect(remindText("0")).toBe("Đúng giờ");
  });

  it("names the lead time in minutes otherwise", () => {
    expect(remindText(10)).toBe("Trước 10p");
    expect(remindText("45")).toBe("Trước 45p");
  });
});

describe("the Monday-first order the day strip walks", () => {
  it("covers every weekday exactly once", () => {
    expect(MONDAY_FIRST).toHaveLength(7);
    expect([...MONDAY_FIRST].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("prints the labels Monday first and Sunday last", () => {
    expect(MONDAY_FIRST.map((i) => DAY_LABELS[i])).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
  });
});

describe("the three stamps the screens print", () => {
  it("reads the clock as hours and minutes, padded", () => {
    expect(clockStamp(new Date(2027, 0, 6, 6, 5))).toBe("06:05");
    expect(clockStamp(new Date(2027, 0, 6, 0, 0))).toBe("00:00");
    expect(clockStamp(new Date(2027, 0, 6, 17, 30))).toBe("17:30");
  });

  it("spells the weekday out over the header and drops the year", () => {
    expect(headerDateLine(new Date(2027, 0, 3))).toBe("Chủ Nhật, 03/01");
    expect(headerDateLine(new Date(2027, 0, 6))).toBe("Thứ Tư, 06/01");
    expect(headerDateLine(new Date(2026, 11, 31))).toBe("Thứ Năm, 31/12");
  });

  it("stamps a note with day, month and the minute it changed", () => {
    expect(fmtStamp(new Date(2027, 0, 5, 9, 7).getTime())).toBe("05/01 · 09:07");
    expect(fmtStamp(new Date(2026, 11, 31, 23, 59).getTime())).toBe("31/12 · 23:59");
  });

  it("still answers when it is asked for the machine clock", () => {
    expect(clockStamp()).toMatch(/^\d{2}:\d{2}$/);
    expect(headerDateLine()).toMatch(/^(Thứ \p{L}+|Chủ Nhật), \d{2}\/\d{2}$/u);
  });
});

describe("minuteOfDay", () => {
  it("counts minutes past midnight, the unit the row windows are already written in", () => {
    expect(minuteOfDay(new Date(2027, 0, 2, 0, 0))).toBe(0);
    expect(minuteOfDay(new Date(2027, 0, 2, 9, 30))).toBe(570);
    expect(minuteOfDay(new Date(2027, 0, 2, 23, 59))).toBe(1439);
  });
});
