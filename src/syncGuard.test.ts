import { describe, expect, it } from "vitest";
import { createSyncGuard } from "./syncGuard.ts";

describe("syncGuard", () => {
  it("lets a sync that was never overtaken write", () => {
    const guard = createSyncGuard();
    const writes: string[] = [];
    const token = guard.begin();
    expect(guard.commit(token, (value: string) => writes.push(value), "diff")).toBe(true);
    expect(writes).toEqual(["diff"]);
  });

  it("refuses a sync that was overtaken while it was waiting", () => {
    const guard = createSyncGuard();
    const writes: string[] = [];
    const stale = guard.begin();
    const fresh = guard.begin();
    expect(guard.commit(stale, (value: string) => writes.push(value), "old list")).toBe(false);
    expect(writes).toEqual([]);
    expect(guard.commit(fresh, (value: string) => writes.push(value), "new list")).toBe(true);
    expect(writes).toEqual(["new list"]);
  });

  it("only ever admits the last of three overlapping syncs", () => {
    const guard = createSyncGuard();
    const tokens = [guard.begin(), guard.begin(), guard.begin()];
    const admitted = tokens.filter((t) => guard.isCurrent(t));
    expect(admitted).toEqual([tokens[2]]);
  });

  it("does not undo a write that landed before the next sync began", () => {
    const guard = createSyncGuard();
    const writes: string[] = [];
    const first = guard.begin();
    guard.commit(first, (value: string) => writes.push(value), "one");
    guard.begin();
    expect(writes).toEqual(["one"]);
  });

  it("never admits a token it did not hand out", () => {
    const guard = createSyncGuard();
    expect(guard.isCurrent(0)).toBe(false);
    expect(guard.isCurrent(-1)).toBe(false);
    expect(guard.isCurrent(9_999)).toBe(false);
    const other = createSyncGuard();
    expect(guard.isCurrent(other.begin())).toBe(false);
  });

  it("admits again after the winner finishes and a new edit starts", () => {
    const guard = createSyncGuard();
    const first = guard.begin();
    expect(guard.isCurrent(first)).toBe(true);
    const second = guard.begin();
    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
  });
});
