import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SLOT_NAMES, groupSlotFor, slotClass, slotDotClass } from "./theme.ts";

/* The stylesheet is the only place a slot colour is written down, so it is the thing this suite has to
   agree with: a name that has no rule behind it renders an invisible dot, and nothing on screen says so. */
const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");

describe("the eight slot colours", () => {
  it("are named exactly as many times as the data contract allows an index", () => {
    expect(SLOT_NAMES).toHaveLength(8);
  });

  it("have a rule behind every class the helpers can emit", () => {
    for (let i = 0; i < 8; i++) {
      expect(slotClass(i)).toBe(`slot-${i}`);
      expect(slotDotClass(i)).toBe(`slot-${i}-dot`);
      expect(css.includes(`.slot-${i} {`)).toBe(true);
      expect(css.includes(`.slot-${i}-dot {`)).toBe(true);
    }
  });

  it("pulls a colour index outside the palette back onto a named slot", () => {
    expect(slotClass(-3)).toBe("slot-0");
    expect(slotClass(9)).toBe("slot-7");
    expect(slotDotClass(-1)).toBe("slot-0-dot");
    expect(slotClass(Number.NaN)).toBe("slot-0");
    expect(slotClass(Number.POSITIVE_INFINITY)).toBe("slot-0");
  });
});

describe("the colour a group label gets", () => {
  it("lands inside the palette for every label the app ships", () => {
    for (const label of ["Cá nhân", "Học tập", "Dự án", "Sức khỏe", ""]) {
      expect(groupSlotFor(label)).toBeGreaterThanOrEqual(0);
      expect(groupSlotFor(label)).toBeLessThan(8);
    }
  });

  it("answers the same way each time the same label is read", () => {
    for (const label of ["Cá nhân", "Học tập", "Đọc sách", "group with spaces"]) {
      expect(groupSlotFor(label)).toBe(groupSlotFor(label));
    }
  });

  it("survives a label the row did not carry", () => {
    expect(groupSlotFor("")).toBe(0);
    expect(groupSlotFor(undefined as unknown as string)).toBe(0);
    expect(groupSlotFor("Dự án")).toBe(groupSlotFor("Dự án"));
  });

  it("sits still: the labels the seed carries land on the colours the screens show", () => {
    /* Two labels may share a colour and that is the contract, not a bug — the text identifies a group,
       the colour only helps scanning. `Cá nhân` and `Dự án` both read as slot 0. */
    expect(["Cá nhân", "Học tập", "Dự án", "Sức khỏe"].map(groupSlotFor)).toEqual([0, 5, 0, 6]);
  });
});
