import { toMin } from "./time.ts";
import type { ExportFile, Item, Note, PomodoroStats } from "./types.ts";

/** The keys the app owns. `legacyItems` is read only to migrate and is never written. */
export const KEYS = {
  items: "tempinum:v2:items",
  legacyItems: "tempinum:v1:items",
  notes: "tempinum:v1:notes",
  pomodoro: "tempinum:v1:pomodoro",
  theme: "tempinum:v1:theme",
} as const;

export function itemsCorruptKey(stamp: number): string {
  return `${KEYS.items}:corrupt:${stamp}`;
}

export function notesCorruptKey(stamp: number): string {
  return `${KEYS.notes}:corrupt:${stamp}`;
}

/** The only place these three numbers exist. A sheet that hardcodes one of them has two owners. */
export const LIMITS = { title: 120, note: 500, group: 24 } as const;

export const RESERVED_NOTIFICATION_IDS = { test: 999, pomodoro: 950 } as const;

/** The ceiling the owner set on 2027-01-02: how many rows a schedule may hold. A device never stores
    more than this, so the highest slot number a row can carry is one less — counted from zero. */
export const MAX_ITEMS = 50;

/** The inclusive upper bound of `slotNumber`. Kept as `MAX_ITEMS - 1` so the count and the index range
    cannot drift apart: 50 places are numbered 0 through 49, and 49 is the last one that exists. */
export const MAX_SLOT_NUMBER = MAX_ITEMS - 1;

/** Whether one more row still has a place. The hand-add path needs it as its own question because the sheet
    reads the row ceiling, not the template's: below `MAX_ITEMS` rows, `lowestFree` can never reach
    `MAX_SLOT_NUMBER + 1`, so this one check is what keeps `slotNumber` inside the contract it is named in. */
export function roomForItem(count: number): boolean {
  return count < MAX_ITEMS;
}

/** What the owner set on 2027-01-02: the row ceiling doubled, because a row is counted as arming two
    bells on a day — its start and its remind-before. It stays clear of Android's concurrent-alarm
    ceiling, and a device that disagrees during the real-device test changes this line and nothing else.
    How the two bells are named is `src/notifications.ts` (T013), which must not pick its own ceiling. */
export const MAX_ALARMS_PER_DAY = MAX_ITEMS * 2;

/** The arithmetic is fixed by the contract; what keeps 999 and 950 out of its range is the input
    guard in `validateItem`, not a special case here. */
export function notificationId(slotNumber: number, weekday: number): number {
  return 1000 + slotNumber * 10 + weekday;
}

/** The storage surface this module is allowed to touch. `localStorage` satisfies it structurally, so a
    rule that needs no DOM can be scored in the node environment the gate runs Vitest in. */
export type StorageLike = {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
};

export type ItemsRead = {
  status: "empty" | "ok" | "corrupt";
  items: Item[];
  /** Set when `status` is `corrupt`: the key the undecodable bytes were copied to. */
  archiveKey?: string;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function isClock(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return !!match && Number(match[1]) < 24 && Number(match[2]) < 60;
}

/** Returns a normalised row carrying only the eleven contract fields, or null when the row is not
    an item. Field order is fixed here so a stray key cannot survive a save. */
export function validateItem(value: unknown): Item | null {
  if (!isRecord(value)) return null;
  const { id, slotNumber, title, daysOfWeek, startTime, endTime, remindBeforeMinutes, note, enabled, colorId, group } = value;

  if (typeof id !== "string" || id === "") return null;
  if (!isInt(slotNumber, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (typeof title !== "string" || title.length > LIMITS.title) return null;
  if (!Array.isArray(daysOfWeek) || !daysOfWeek.every((d) => isInt(d, 0, 6))) return null;
  if (!isClock(startTime) || !isClock(endTime)) return null;
  /* A row is a window, not a pair of instants: an empty or backwards one has no minute to be running in,
     and `src/components/NowCard.tsx` would divide by its length. The owner set this on 2027-01-02, which also
     means a shift that crosses midnight cannot be one row — it is two, so it gets two slots and two bells. */
  if (toMin(endTime) <= toMin(startTime)) return null;
  if (!isInt(remindBeforeMinutes, 0, 1439)) return null;
  if (typeof note !== "string" || note.length > LIMITS.note) return null;
  if (typeof enabled !== "boolean") return null;
  if (!isInt(colorId, 0, 7)) return null;
  if (typeof group !== "string" || group.length > LIMITS.group) return null;

  return {
    id,
    slotNumber,
    title,
    daysOfWeek: daysOfWeek as number[],
    startTime,
    endTime,
    remindBeforeMinutes,
    note,
    enabled,
    colorId,
    group,
  };
}

function archive(storage: StorageLike, raw: string, stamp: number): string {
  const archiveKey = itemsCorruptKey(stamp);
  storage.setItem(archiveKey, raw);
  return archiveKey;
}

/** A key that was never written is a valid empty schedule. Bytes that cannot be read are reported as
    corrupt, copied aside, and left exactly where they are — the app never repairs data by deleting it. */
export function readItems(storage: StorageLike, now: () => number = Date.now): ItemsRead {
  const raw = storage.getItem(KEYS.items);
  if (raw === null) return { status: "empty", items: [] };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "corrupt", items: [], archiveKey: archive(storage, raw, now()) };
  }
  if (!Array.isArray(parsed)) {
    return { status: "corrupt", items: [], archiveKey: archive(storage, raw, now()) };
  }

  const items = parsed.map(validateItem);
  const survivors = items.filter((i): i is Item => i !== null);
  if (survivors.length === items.length) return { status: "ok", items: survivors };
  return { status: "corrupt", items: survivors, archiveKey: archive(storage, raw, now()) };
}

export function writeItems(storage: StorageLike, items: Item[]): void {
  storage.setItem(KEYS.items, JSON.stringify(items));
}

/** v1 rows carry neither `colorId` nor `group`; they arrive with the v2 defaults and keep their
    `slotNumber`, which is what their armed alerts are named after. */
function toV2(value: unknown): Item | null {
  if (!isRecord(value)) return null;
  return validateItem({ colorId: 0, group: "", ...value });
}

export function migrateV1Items(storage: StorageLike, now: () => number = Date.now): ItemsRead | null {
  const raw = storage.getItem(KEYS.legacyItems);
  if (raw === null) return null;
  if (storage.getItem(KEYS.items) !== null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "corrupt", items: [], archiveKey: archive(storage, raw, now()) };
  }
  if (!Array.isArray(parsed)) {
    return { status: "corrupt", items: [], archiveKey: archive(storage, raw, now()) };
  }

  const items = parsed.map(toV2).filter((i): i is Item => i !== null);
  writeItems(storage, items);
  const broken = parsed.length !== items.length;
  return {
    status: broken ? "corrupt" : "ok",
    items,
    ...(broken ? { archiveKey: archive(storage, raw, now()) } : {}),
  };
}

/** A schedule the owner cleared on purpose must not gain sample rows back, so seeding answers to
    "has this device ever held items" rather than "is the list empty". */
export function seedIfFresh(storage: StorageLike, seed: Item[], now: () => number = Date.now): ItemsRead {
  if (storage.getItem(KEYS.items) !== null || storage.getItem(KEYS.legacyItems) !== null) {
    return readItems(storage, now);
  }
  writeItems(storage, seed);
  return { status: "ok", items: seed };
}

export function buildExport(input: {
  items: Item[];
  notes: Note[];
  pomodoro?: PomodoroStats;
}): ExportFile {
  const file: ExportFile = { app: "tempinum", version: 4, items: input.items, notes: input.notes };
  if (input.pomodoro) file.pomodoro = input.pomodoro;
  return file;
}

export type ImportOutcome =
  | { status: "refused"; reason: "not-json" | "not-object" | "missing-app" | "bad-version" | "bad-items" | "bad-notes" | "no-valid-rows" }
  | {
      status: "ok";
      items: Item[];
      /** null means the key was absent, which leaves the device notes alone; an empty array is a
          deliberate delete. Field rules for a note belong to `src/notes.ts`. */
      notes: Note[] | null;
      pomodoro: PomodoroStats | null;
      reissuedSlots: number;
      reissuedIds: number;
    };

/** An id for a row this device created. The fallback exists because a WebView old enough to lack
    `randomUUID` is a real device state; ids only have to be unique inside one key. */
export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A file may omit the slot number the machine has to fill in. Judging the row before filling it in
    would drop exactly the rows this repair exists for, so an absent slot travels as a sentinel that
    no real row can hold — `validateItem` still rejects every other malformed field. */
const SLOT_TO_ASSIGN = Number.MAX_SAFE_INTEGER;

function slotOf(raw: unknown): number {
  return isRecord(raw) && isInt(raw.slotNumber, 0, MAX_SLOT_NUMBER) ? raw.slotNumber : SLOT_TO_ASSIGN;
}

/** The smallest number nobody is using. Exported because appending a timetable must count free numbers
    exactly the way importing one does, or the two paths hand out the same slot twice. */
export function lowestFree(taken: Set<number>): number {
  let n = 0;
  while (taken.has(n)) n += 1;
  return n;
}

export function parseImport(text: string): ImportOutcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { status: "refused", reason: "not-json" };
  }
  if (!isRecord(parsed)) return { status: "refused", reason: "not-object" };
  if (parsed.app !== "tempinum") return { status: "refused", reason: "missing-app" };
  if (!isInt(parsed.version, 1, 4)) return { status: "refused", reason: "bad-version" };

  const rawItems = parsed.items ?? [];
  if (!Array.isArray(rawItems)) return { status: "refused", reason: "bad-items" };
  const rows = rawItems
    .map((raw) => validateItem(isRecord(raw) ? { ...raw, slotNumber: slotOf(raw) } : raw))
    .filter((i): i is Item => i !== null);
  if (rows.length === 0 && rawItems.length > 0) return { status: "refused", reason: "no-valid-rows" };

  const rawNotes = parsed.notes;
  if (rawNotes !== undefined && !Array.isArray(rawNotes)) return { status: "refused", reason: "bad-notes" };

  const takenSlots = new Set<number>();
  const takenIds = new Set<string>();
  let reissuedSlots = 0;
  let reissuedIds = 0;

  const items = rows.map((row) => {
    let { id, slotNumber } = row;
    if (slotNumber === SLOT_TO_ASSIGN || takenSlots.has(slotNumber)) {
      slotNumber = lowestFree(takenSlots);
      reissuedSlots += 1;
    }
    takenSlots.add(slotNumber);
    if (takenIds.has(id)) {
      id = newId();
      reissuedIds += 1;
    }
    takenIds.add(id);
    return { ...row, id, slotNumber };
  });

  const pomodoro = isRecord(parsed.pomodoro) ? (parsed.pomodoro as unknown as PomodoroStats) : null;
  return {
    status: "ok",
    items,
    notes: rawNotes === undefined ? null : (rawNotes as Note[]),
    pomodoro,
    reissuedSlots,
    reissuedIds,
  };
}
