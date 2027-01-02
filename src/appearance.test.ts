import { describe, expect, it } from "vitest";
import { KEYS } from "./store.ts";
import { TestStorage } from "./testLocalStorage.ts";
import { readThemePref, resolveTheme, writeThemePref } from "./appearance.ts";

/* The preference and the paint are two different things: what the device remembers is the choice
   ("auto" keeps following the system after a reboot), and what the stylesheet needs is one of its two
   own selectors. A module that conflates them stores "dark" for an auto device and freezes it. */
describe("the stored theme preference", () => {
  it("reads as auto on a device that never chose, and a read writes nothing", () => {
    const storage = new TestStorage();
    expect(readThemePref(storage)).toBe("auto");
    expect(storage.length).toBe(0);
  });

  it("round-trips each of the three choices under the theme key", () => {
    for (const pref of ["auto", "light", "dark"] as const) {
      const storage = new TestStorage();
      writeThemePref(storage, pref);
      expect(storage.getItem(KEYS.theme)).toBe(pref);
      expect(readThemePref(storage)).toBe(pref);
    }
  });

  it("falls back to auto for anything that is not one of the three", () => {
    for (const junk of ["blue", "", "AUTO", "tempinum:v1:theme", "{"]) {
      const storage = new TestStorage();
      storage.setItem(KEYS.theme, junk);
      expect(readThemePref(storage)).toBe("auto");
    }
  });

  it("ignores a value stored under another key's name", () => {
    const storage = new TestStorage();
    storage.setItem("tempinum:v2:theme", "dark");
    expect(readThemePref(storage)).toBe("auto");
  });
});

describe("resolving a preference into a paintable theme", () => {
  it("hands an auto choice to the system", () => {
    expect(resolveTheme("auto", true)).toBe("dark");
    expect(resolveTheme("auto", false)).toBe("light");
  });

  it("keeps an explicit choice against a disagreeing system", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});
