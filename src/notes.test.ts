import { describe, expect, it } from "vitest";
import { KEYS, LIMITS } from "./store.ts";
import { TestStorage } from "./testLocalStorage.ts";
import { addNote, createNote, readNotes, removeNote, reviseNote, sortNotes, togglePin, validateNote, writeNotes } from "./notes.ts";
import type { Note } from "./types.ts";

const T0 = 1_766_000_000_000;
const HOUR = 3_600_000;

function note(over: Partial<Note> = {}): Note {
  return { id: "n-1", text: "Nhắc đo allowWhileIdle", createdAt: T0, updatedAt: T0 + HOUR, pinned: false, ...over };
}

function stored(notes: Note[]): TestStorage {
  const storage = new TestStorage();
  writeNotes(storage, notes);
  return storage;
}

describe("the note shape", () => {
  it("accepts a row the contract describes", () => {
    expect(validateNote(note())).toEqual(note());
  });

  it("refuses a note with nothing in it", () => {
    expect(validateNote(note({ text: "" }))).toBeNull();
    expect(validateNote(note({ text: "   " }))).toBeNull();
  });

  it("caps text at the limit the store declares, not a copy of it", () => {
    expect(LIMITS.note).toBe(500);
    expect(validateNote(note({ text: "a".repeat(500) }))).not.toBeNull();
    expect(validateNote(note({ text: "a".repeat(501) }))).toBeNull();
  });

  it("refuses a row whose pinned flag is not a boolean", () => {
    expect(validateNote({ ...note(), pinned: 1 })).toBeNull();
    expect(validateNote({ ...note(), pinned: undefined })).toBeNull();
  });

  it("clamps a stamp no Date can hold instead of throwing", () => {
    const clamped = validateNote(note({ createdAt: 8.64e15 + 1e12, updatedAt: 8.64e15 + 2e12 }));
    expect(clamped?.createdAt).toBe(8.64e15);
    expect(clamped?.updatedAt).toBe(8.64e15);
  });

  it("raises an absurdly early update stamp to the creation stamp", () => {
    const row = validateNote(note({ createdAt: T0, updatedAt: -8.64e15 - 1e12 }));
    expect(row?.updatedAt).toBe(T0);
  });
});

describe("note edits", () => {
  it("creates a note from text that has content", () => {
    const created = createNote("Mua sữa", () => T0);
    expect(created).not.toBeNull();
    expect(created?.text).toBe("Mua sữa");
    expect(created?.pinned).toBe(false);
    expect(created?.updatedAt).toBe(T0);
  });

  it("stores nothing when the text is empty", () => {
    expect(createNote("", () => T0)).toBeNull();
    expect(createNote("   ", () => T0)).toBeNull();
  });

  it("never lets updatedAt run before createdAt", () => {
    const born = createNote("Việc hôm nay", () => T0)!;
    const rewound = reviseNote(born, "Việc hôm nay nhé", () => T0 - 10 * HOUR);
    expect(rewound.updatedAt).toBe(born.createdAt);
    expect(rewound.text).toBe("Việc hôm nay nhé");
    expect(rewound.createdAt).toBe(born.createdAt);
  });

  it("keeps the id and the creation stamp through an edit", () => {
    const born = createNote("A", () => T0)!;
    const edited = reviseNote(born, "B", () => T0 + HOUR);
    expect(edited.id).toBe(born.id);
    expect(edited.createdAt).toBe(born.createdAt);
    expect(edited.updatedAt).toBe(T0 + HOUR);
  });

  it("flips pinned without touching the stamps", () => {
    const born = note();
    expect(togglePin(born).pinned).toBe(true);
    expect(togglePin(togglePin(born))).toEqual({ ...born });
  });
});

describe("note order", () => {
  it("puts pinned first, then most recently edited", () => {
    const list = [
      note({ id: "a", pinned: false, updatedAt: T0 + 9 * HOUR }),
      note({ id: "b", pinned: true, updatedAt: T0 + 1 * HOUR }),
      note({ id: "c", pinned: false, updatedAt: T0 + 3 * HOUR }),
      note({ id: "d", pinned: true, updatedAt: T0 + 5 * HOUR }),
    ];
    expect(sortNotes(list).map((n) => n.id)).toEqual(["d", "b", "a", "c"]);
  });

  it("does not reorder the list it was handed", () => {
    const list = [note({ id: "a", updatedAt: T0 }), note({ id: "b", updatedAt: T0 + HOUR })];
    sortNotes(list);
    expect(list.map((n) => n.id)).toEqual(["a", "b"]);
  });
});

describe("notes in storage", () => {
  it("is empty, not corrupt, when the key was never written", () => {
    const storage = new TestStorage();
    expect(readNotes(storage, () => 1)).toEqual({ status: "empty", notes: [] });
    expect(storage.snapshot()).toEqual({});
  });

  it("keeps the key in the order the panel shows", () => {
    const storage = stored([note({ id: "a", updatedAt: T0 + 9 * HOUR }), note({ id: "b", pinned: true, updatedAt: T0 })]);
    const raw = JSON.parse(storage.getItem(KEYS.notes)!);
    expect(raw.map((n: Note) => n.id)).toEqual(["b", "a"]);
  });

  it("writes an empty list rather than dropping the key", () => {
    const storage = new TestStorage();
    writeNotes(storage, []);
    expect(storage.getItem(KEYS.notes)).toBe("[]");
  });

  it("never stores an empty note", () => {
    const storage = stored([note({ id: "a" })]);
    const after = addNote(storage, "   ", () => T0);
    expect(after.notes.map((n) => n.id)).toEqual(["a"]);
    expect(JSON.parse(storage.getItem(KEYS.notes)!)).toHaveLength(1);
  });

  it("archives bytes it cannot read and leaves the live key alone", () => {
    const broken = '[{"id":"n-1","text":"ok","createdAt":1,"updatedAt":2,"pinned":false},{"id":"n-2"}]';
    const storage = new TestStorage();
    storage.setItem(KEYS.notes, broken);
    const read = readNotes(storage, () => 1766985240000);
    expect(read.status).toBe("corrupt");
    expect(read.notes.map((n) => n.id)).toEqual(["n-1"]);
    expect(read.archiveKey).toBe("tempinum:v1:notes:corrupt:1766985240000");
    expect(storage.getItem("tempinum:v1:notes:corrupt:1766985240000")).toBe(broken);
    expect(storage.getItem(KEYS.notes)).toBe(broken);
  });

  it("shows no rows when the bytes will not parse at all", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.notes, '[{"id":"n-1","text":"ok","createdAt":1,');
    const read = readNotes(storage, () => 3);
    expect(read.status).toBe("corrupt");
    expect(read.notes).toEqual([]);
    expect(storage.getItem("tempinum:v1:notes:corrupt:3")).toBe('[{"id":"n-1","text":"ok","createdAt":1,');
  });

  it("reports a value that is not an array as corrupt, and keeps the bytes", () => {
    const storage = new TestStorage();
    storage.setItem(KEYS.notes, '{"id":"n-1"}');
    const read = readNotes(storage, () => 7);
    expect(read.status).toBe("corrupt");
    expect(storage.getItem("tempinum:v1:notes:corrupt:7")).toBe('{"id":"n-1"}');
    expect(storage.getItem(KEYS.notes)).toBe('{"id":"n-1"}');
  });

  it("writes over the live key without touching the archive it copied", () => {
    /* The repair-on-first-edit promise means a write replaces the readable list, never the bytes that
       could not be read. Nothing in the app deletes a key, so this is the law stated where it can break. */
    const storage = new TestStorage();
    storage.setItem(KEYS.notes, '{"id":"n-1"}');
    readNotes(storage, () => 7);

    writeNotes(storage, [note({ id: "n-2", text: "ghi chú thật sự" })]);

    expect(storage.getItem("tempinum:v1:notes:corrupt:7")).toBe('{"id":"n-1"}');
    expect(JSON.parse(storage.getItem(KEYS.notes) ?? "")).toEqual([
      { id: "n-2", text: "ghi chú thật sự", createdAt: T0, updatedAt: T0 + HOUR, pinned: false },
    ]);
  });

  it("removes by id and keeps the rest in order", () => {
    const storage = stored([
      note({ id: "a", updatedAt: T0 + 2 * HOUR }),
      note({ id: "b", pinned: true, updatedAt: T0 + HOUR }),
      note({ id: "c", updatedAt: T0 + 3 * HOUR }),
    ]);
    const after = removeNote(storage, "b", () => T0);
    expect(after.notes.map((n) => n.id)).toEqual(["c", "a"]);
    expect(after.status).toBe("ok");
  });
});
