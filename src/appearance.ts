import { KEYS, type StorageLike } from "./store.ts";
import type { ThemePreference } from "./types.ts";

/* Two different things live here and keeping them apart is the whole point: the device remembers the
   choice, the stylesheet only understands two selectors. Storing the resolved value would freeze an
   "auto" device on whatever the system said the day it last opened the app. */

/** A read never writes: a device that never chose holds no theme key at all, and inventing one here
    would make the absence indistinguishable from a choice nobody made. */
export function readThemePref(storage: StorageLike): ThemePreference {
  const raw = storage.getItem(KEYS.theme);
  if (raw === "auto" || raw === "light" || raw === "dark") return raw;
  return "auto";
}

export function writeThemePref(storage: StorageLike, pref: ThemePreference): void {
  storage.setItem(KEYS.theme, pref);
}

export function resolveTheme(pref: ThemePreference, systemDark: boolean): "light" | "dark" {
  return pref === "auto" ? (systemDark ? "dark" : "light") : pref;
}
