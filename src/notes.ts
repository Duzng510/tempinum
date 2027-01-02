import { KEYS, LIMITS, isRecord, newId, notesCorruptKey, type StorageLike } from "./store.ts";
import type { Note } from "./types.ts";

/** The furthest instant a `Date` can represent. A stamp beyond it stays a number but reads as an
    invalid date everywhere else, so an absurd value is pulled to the edge rather than thrown away. */
const DATE_LIMIT_MS = 8.64e15;

export type NotesRead = {
  status: "empty" | "ok" | "corrupt";
  notes: Note[];
  archiveKey?: string;
};

function clampStamp(value: number): number {
  return Math.min(Math.max(value, -DATE_LIMIT_MS), DATE_LIMIT_MS);
}

/** Pinned rows first, then the most recently edited. The panel, the key and the export file all read
    through this function so the three cannot drift apart. */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => (a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : b.updatedAt - a.updatedAt));
}

export function validateNote(value: unknown): Note | null {
  if (!isRecord(value)) return null;
  const { id, text, createdAt, updatedAt, pinned } = value;
  if (typeof id !== "string" || id === "") return null;
  if (typeof text !== "string" || text.trim() === "" || text.length > LIMITS.note) return null;
  if (typeof pinned !== "boolean") return null;
  if (typeof createdAt !== "number" || !Number.isFinite(createdAt)) return null;
  if (typeof updatedAt !== "number" || !Number.isFinite(updatedAt)) return null;

  const created = clampStamp(createdAt);
  return { id, text, createdAt: created, updatedAt: Math.max(clampStamp(updatedAt), created), pinned };
}

export function readNotes(storage: StorageLike, now: () => number = Date.now): NotesRead {
  const raw = storage.getItem(KEYS.notes);
  if (raw === null) return { status: "empty", notes: [] };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "corrupt", notes: [], archiveKey: stash(storage, raw, now()) };
  }
  if (!Array.isArray(parsed)) {
    return { status: "corrupt", notes: [], archiveKey: stash(storage, raw, now()) };
  }

  const rows = parsed.map((row) => validateNote(row)).filter((n): n is Note => n !== null);
  const notes = sortNotes(rows);
  if (rows.length === parsed.length) return { status: "ok", notes };
  return { status: "corrupt", notes, archiveKey: stash(storage, raw, now()) };
}

function stash(storage: StorageLike, raw: string, stamp: number): string {
  const archiveKey = notesCorruptKey(stamp);
  storage.setItem(archiveKey, raw);
  return archiveKey;
}

export function writeNotes(storage: StorageLike, notes: Note[]): void {
  const rows = notes.map((n) => validateNote(n)).filter((n): n is Note => n !== null);
  storage.setItem(KEYS.notes, JSON.stringify(sortNotes(rows)));
}

export function createNote(text: string, now: () => number = Date.now): Note | null {
  if (text.trim() === "" || text.length > LIMITS.note) return null;
  const stamp = clampStamp(now());
  return { id: newId(), text, createdAt: stamp, updatedAt: stamp, pinned: false };
}

/** An edit that arrives with a clock behind the creation stamp keeps the creation stamp: the row never
    claims it was edited before it existed. */
export function reviseNote(note: Note, text: string, now: () => number = Date.now): Note {
  const stamp = Math.max(clampStamp(now()), note.createdAt);
  return { ...note, text, updatedAt: stamp };
}

export function togglePin(note: Note): Note {
  return { ...note, pinned: !note.pinned };
}

export function addNote(storage: StorageLike, text: string, now: () => number = Date.now): NotesRead {
  const read = readNotes(storage, now);
  const created = createNote(text, now);
  if (created === null || read.status === "corrupt") return read;
  writeNotes(storage, [...read.notes, created]);
  return { status: "ok", notes: sortNotes([...read.notes, created]) };
}

export function removeNote(storage: StorageLike, id: string, now: () => number = Date.now): NotesRead {
  const read = readNotes(storage, now);
  if (read.status === "corrupt") return read;
  const notes = sortNotes(read.notes.filter((n) => n.id !== id));
  writeNotes(storage, notes);
  return { status: "ok", notes };
}
