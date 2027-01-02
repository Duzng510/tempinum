import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MAX_ALARMS_PER_DAY,
  MAX_SLOT_NUMBER,
  RESERVED_NOTIFICATION_IDS,
  notificationId,
} from "./store.ts";
import { ALERT_CHANNEL_ID, REMIND_ID_OFFSET, remindNotificationId } from "./notifications.ts";

/** Every (slot, weekday) pair the contract allows: a fully booked schedule across a full week. */
function allPairs(): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let slot = 0; slot <= MAX_SLOT_NUMBER; slot += 1) {
    for (let weekday = 0; weekday <= 6; weekday += 1) pairs.push([slot, weekday]);
  }
  return pairs;
}

function idsOn(weekday: number, band: (slot: number, day: number) => number): Set<number> {
  const out = new Set<number>();
  for (let slot = 0; slot <= MAX_SLOT_NUMBER; slot += 1) out.add(band(slot, weekday));
  return out;
}

describe("the remind-before bell's id band", () => {
  it("is the start band shifted by one named offset, not a second formula", () => {
    expect(REMIND_ID_OFFSET).toBe(1000);
    for (const [slot, weekday] of allPairs()) {
      expect(remindNotificationId(slot, weekday)).toBe(notificationId(slot, weekday) + REMIND_ID_OFFSET);
    }
  });

  it("covers 2000..2496, disjoint from the start band 1000..1496", () => {
    const start = new Set(allPairs().map(([slot, weekday]) => notificationId(slot, weekday)));
    const remind = new Set(allPairs().map(([slot, weekday]) => remindNotificationId(slot, weekday)));
    expect(Math.min(...start)).toBe(1000);
    expect(Math.max(...start)).toBe(1496);
    expect(Math.min(...remind)).toBe(2000);
    expect(Math.max(...remind)).toBe(2496);
    expect([...remind].filter((id) => start.has(id))).toEqual([]);
  });

  it("hands the two bells of one row two different ids", () => {
    for (const [slot, weekday] of allPairs()) {
      expect(remindNotificationId(slot, weekday)).not.toBe(notificationId(slot, weekday));
    }
  });

  it("still cannot reach the two reserved ids", () => {
    for (const [slot, weekday] of allPairs()) {
      expect(remindNotificationId(slot, weekday)).not.toBe(RESERVED_NOTIFICATION_IDS.test);
      expect(remindNotificationId(slot, weekday)).not.toBe(RESERVED_NOTIFICATION_IDS.pomodoro);
    }
  });

  it("arms exactly MAX_ALARMS_PER_DAY ids on a fully booked day", () => {
    const day = new Set([...idsOn(1, notificationId), ...idsOn(1, remindNotificationId)]);
    expect(MAX_ALARMS_PER_DAY).toBe(100);
    expect(day.size).toBe(MAX_ALARMS_PER_DAY);
  });
});

describe("the alert channel", () => {
  it("is the one id the spec names, so no call site writes its own", () => {
    expect(ALERT_CHANNEL_ID).toBe("tempinum-alerts");
  });
});

/* The three §6 declarations live in XML, so this reads the committed file instead of a JS mirror of it:
   a permission the manifest loses is a silent alert, and correct code cannot compensate for it. */
const manifest = readFileSync(new URL("../android/app/src/main/AndroidManifest.xml", import.meta.url), "utf8");

/** Whole `<uses-permission>` elements carrying this permission name, so an attribute is read off the tag
    it belongs to. A bare "does the file contain the string" test cannot work here: the line that removes
    `SCHEDULE_EXACT_ALARM` names it, so its presence proves nothing either way. */
function permissionTags(name: string): string[] {
  return (manifest.match(/<uses-permission\b[^>]*>/g) ?? []).filter((tag) =>
    tag.includes(`android.permission.${name}"`),
  );
}

function isRemoved(tag: string): boolean {
  return /tools:node\s*=\s*"remove"/.test(tag);
}

describe("the android manifest the alerts depend on", () => {
  it("asks for the notification permission and for exact alarms", () => {
    expect(permissionTags("POST_NOTIFICATIONS")).toHaveLength(1);
    expect(permissionTags("USE_EXACT_ALARM")).toHaveLength(1);
  });

  it("removes the exact-alarm permission the plugin merges in", () => {
    const merged = permissionTags("SCHEDULE_EXACT_ALARM");
    expect(merged).toHaveLength(1);
    expect(merged.every(isRemoved)).toBe(true);
  });

  it("grants itself exactly one of the two exact-alarm permissions", () => {
    const granted = ["USE_EXACT_ALARM", "SCHEDULE_EXACT_ALARM"]
      .flatMap((name) => permissionTags(name).filter((tag) => !isRemoved(tag)).map(() => name));
    expect(granted).toEqual(["USE_EXACT_ALARM"]);
  });

  it("declares the tools namespace the remove marker is written in", () => {
    const opening = /<manifest\b[^>]*>/.exec(manifest)?.[0] ?? "";
    expect(opening).toContain('xmlns:tools="http://schemas.android.com/tools"');
  });
});
