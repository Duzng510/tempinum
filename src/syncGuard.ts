export type SyncGuard = {
  /** Marks the start of one sync attempt and returns the token that alone may write its result. */
  begin(): number;
  isCurrent(token: number): boolean;
  /** Runs the write only while `token` is still the newest attempt; answers whether it happened. */
  commit<T>(token: number, write: (value: T) => void, value: T): boolean;
};

/** Two edits can leave two sync attempts in flight, and the slower one resolves last with a snapshot
    that is already wrong. Each attempt carries the number it started with and loses the right to write
    the moment a newer one begins. A write that landed before the next attempt began is not rolled back:
    it was true when it was made. */
export function createSyncGuard(): SyncGuard {
  let newest = 0;
  return {
    begin() {
      newest += 1;
      return newest;
    },
    isCurrent(token) {
      return token > 0 && token === newest;
    },
    commit(token, write, value) {
      if (token <= 0 || token !== newest) return false;
      write(value);
      return true;
    },
  };
}
