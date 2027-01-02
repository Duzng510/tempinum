import { describe, expect, it } from "vitest";
import { DAY_LABELS, dayRangeLabel, remindText, toMin } from "./time.ts";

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
