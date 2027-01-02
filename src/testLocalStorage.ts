import type { StorageLike } from "./store.ts";

/** The fake the storage rules are scored with: a plain map behind the same six methods, so a test can
    prove an archive key was written and the live key was not rewritten. */
export class TestStorage implements StorageLike {
  #map = new Map<string, string>();

  get length(): number {
    return this.#map.size;
  }

  key(index: number): string | null {
    return [...this.#map.keys()][index] ?? null;
  }

  getItem(key: string): string | null {
    return this.#map.has(key) ? this.#map.get(key) ?? null : null;
  }

  setItem(key: string, value: string): void {
    this.#map.set(key, String(value));
  }

  removeItem(key: string): void {
    this.#map.delete(key);
  }

  clear(): void {
    this.#map.clear();
  }

  /** Every key held, with its raw bytes — how a test proves an archive was written and that the
      live key was not rewritten. */
  snapshot(): Record<string, string> {
    return Object.fromEntries(this.#map);
  }
}
