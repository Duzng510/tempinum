import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MAX_ALARMS_PER_DAY,
  MAX_SLOT_NUMBER,
  RESERVED_NOTIFICATION_IDS,
  notificationId,
} from "./store.ts";
import { diffAlerts, planAlerts } from "./alertDiff.ts";
import type { PlannedAlert } from "./alertDiff.ts";
import { SAMPLE_ITEMS } from "./templates.ts";
import type { Item } from "./types.ts";
import {
  ALERT_CHANNEL_ID,
  TEST_ALERT_DELAY_SECONDS,
  armTestAlert,
  bellSpec,
  pendingToArmed,
  remindNotificationId,
  REMIND_ID_OFFSET,
  syncScheduleAlerts,
  ALERT_CHANNEL_LABEL,
} from "./notifications.ts";
import type { AlertDevice } from "./notifications.ts";
import type { LocalNotificationSchema, PendingLocalNotificationSchema } from "@capacitor/local-notifications";
import { Weekday } from "@capacitor/local-notifications";

/** What the device holds for a planned bell, in the shape `getPending()` answers with, so a test can put a
    schedule on a fake device without inventing a second description of one. */
function asPending(plan: readonly PlannedAlert[]): PendingLocalNotificationSchema[] {
  return plan.map((entry) => {
    const { id, title, body, schedule } = bellSpec(entry);
    return { id, title, body, schedule };
  });
}

function row(over: Partial<Item> = {}): Item {
  return {
    id: "it-1",
    slotNumber: 1,
    title: "Chạy bộ buổi sáng",
    daysOfWeek: [1],
    startTime: "06:00",
    endTime: "06:45",
    remindBeforeMinutes: 10,
    note: "Khởi động kỹ trước khi chạy.",
    enabled: true,
    colorId: 2,
    group: "Sức khỏe",
    ...over,
  };
}

/** Rows that stand for nothing but their own bells, so a test can show a diff leaving neighbours alone. */
function neighbours(count: number, firstSlot = 2): Item[] {
  return Array.from({ length: count }, (_, i) =>
    row({ id: `nb-${firstSlot + i}`, slotNumber: firstSlot + i, title: `Mục ${firstSlot + i}`, remindBeforeMinutes: 0 }),
  );
}

/** The device the arming code would talk to, replaced by a list of what it was asked to do. */
function fakeDevice(opts: { pending?: PendingLocalNotificationSchema[]; granted?: boolean; native?: boolean } = {}) {
  const calls: string[] = [];
  const cancelled: number[] = [];
  const armed: LocalNotificationSchema[] = [];
  const device: AlertDevice = {
    supportsAlerts: opts.native ?? true,
    createChannel: async () => {
      calls.push("channel");
    },
    requestPermission: async () => {
      calls.push("permission");
      return opts.granted ?? true;
    },
    readPending: async () => {
      calls.push("pending");
      return opts.pending ?? [];
    },
    cancel: async (ids) => {
      calls.push("cancel");
      cancelled.push(...ids);
    },
    arm: async (bells) => {
      calls.push("arm");
      armed.push(...bells);
    },
  };
  return { device, calls, cancelled, armed };
}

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

/* The arming module is the only place the plugin is reached, so these score the whole device contract in
   node: what a bell looks like on the way out, what the device says back, and in what order a sync writes. */
describe("a bell of the schedule, as the device is asked to arm it", () => {
  const [start, remind] = planAlerts([row()]);

  it("carries the row's own id, the app's channel and the day and minute it rings on", () => {
    expect(bellSpec(start)).toMatchObject({
      id: notificationId(1, 1),
      title: "Chạy bộ buổi sáng",
      body: "06:00–06:45",
      channelId: ALERT_CHANNEL_ID,
      schedule: { on: { weekday: Weekday.Monday, hour: 6, minute: 0, second: 0 }, allowWhileIdle: true },
    });
  });

  it("arms the remind bell of the same row under the band of its own", () => {
    expect(bellSpec(remind).id).toBe(remindNotificationId(1, 1));
    expect(bellSpec(remind).id).not.toBe(bellSpec(start).id);
  });

  it("rings a reminder that crosses midnight on the evening before, not on the row's day", () => {
    const late = planAlerts([row({ startTime: "00:05", endTime: "00:45" })]);
    expect(bellSpec(late[1]).schedule?.on).toMatchObject({ weekday: Weekday.Sunday, hour: 23, minute: 55 });
  });

  it("repeats every week on the day it names, without being re-armed by the app", () => {
    expect(bellSpec(start).schedule?.repeats).toBeUndefined();
    expect(bellSpec(start).schedule?.at).toBeUndefined();
    expect(bellSpec(start).schedule?.every).toBeUndefined();
  });

  it("refuses to arm a bell whose ringing day it cannot name", () => {
    const broken = { ...start, weekday: 7 };
    expect(() => bellSpec(broken)).toThrow(/7/);
  });

  it("splits the plugin's Sunday-first weekday range from the app's own", () => {
    for (let weekday = 0; weekday <= 6; weekday += 1) {
      expect(bellSpec({ ...start, weekday }).schedule?.on?.weekday).toBe(weekday + 1);
    }
  });
});

describe("what the device reports back, read as an armed bell", () => {
  it("survives the round trip: a schedule the device holds comes back as nothing to sync", () => {
    const plan = planAlerts(SAMPLE_ITEMS);
    const armed = pendingToArmed(asPending(plan));
    const diff = diffAlerts(plan, armed);
    expect(diff.schedule).toEqual([]);
    expect(diff.cancel).toEqual([]);
    expect(diff.unchanged).toHaveLength(plan.length);
  });

  it("reads the plugin's seven weekday values as the app's Sunday-first indexes", () => {
    const listed = [Weekday.Sunday, Weekday.Monday, Weekday.Tuesday, Weekday.Wednesday, Weekday.Thursday, Weekday.Friday, Weekday.Saturday];
    expect(listed.map((day) => pendingToArmed([armedWith(day, 0, 0)])[0].weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("counts the hour and the minute as the minute of the day it rings at", () => {
    expect(pendingToArmed([armedWith(Weekday.Monday, 6, 45)])[0]).toMatchObject({ weekday: 1, minuteOfDay: 405 });
  });

  it("treats a bell whose time it cannot see as one that has to be armed again", () => {
    const blind = pendingToArmed([{ id: notificationId(1, 1), title: "Chạy bộ buổi sáng", body: "06:00–06:45" }]);
    expect(blind[0]).toMatchObject({ weekday: -1, minuteOfDay: -1 });
    expect(diffAlerts(planAlerts([row()]), blind).cancel).toEqual([notificationId(1, 1)]);
  });

  it("carries the text the device shows, which is what a rename is compared on", () => {
    expect(pendingToArmed([armedWith(Weekday.Monday, 6, 0, "Đi bơi")])).toEqual([
      { id: 1011, weekday: 1, minuteOfDay: 360, title: "Đi bơi", body: "06:00–06:45" },
    ]);
  });
});

function armedWith(
  weekday: Weekday,
  hour: number,
  minute: number,
  title = "Chạy bộ buổi sáng",
): PendingLocalNotificationSchema {
  return {
    id: 1011,
    title,
    body: "06:00–06:45",
    schedule: { on: { weekday, hour, minute, second: 0 } },
  };
}

describe("one sync writes the diff, in the order the device needs", () => {
  it("opens the channel and asks for the permission before it touches a bell", async () => {
    const before = planAlerts([row()]);
    const { device, calls } = fakeDevice({ pending: asPending(before) });
    await syncScheduleAlerts(device, [row({ startTime: "07:30", endTime: "08:15" })]);
    expect(calls).toEqual(["channel", "permission", "pending", "cancel", "arm"]);
  });

  it("cancels the bells it is about to re-arm, and never the other way round", async () => {
    const before = planAlerts([row()]);
    const { device, calls, cancelled, armed } = fakeDevice({ pending: asPending(before) });
    await syncScheduleAlerts(device, [row({ startTime: "07:30", endTime: "08:15" })]);
    expect(calls.indexOf("cancel")).toBeLessThan(calls.indexOf("arm"));
    expect(cancelled).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(armed.map((bell) => bell.id)).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(armed.map((bell) => bell.schedule?.on?.hour)).toEqual([7, 7]);
  });

  it("leaves a device that already holds the schedule with nothing to do", async () => {
    const plan = planAlerts([row(), ...neighbours(3)]);
    const { device, calls, cancelled, armed } = fakeDevice({ pending: asPending(plan) });
    const report = await syncScheduleAlerts(device, [row(), ...neighbours(3)]);
    expect(cancelled).toEqual([]);
    expect(armed).toEqual([]);
    expect(calls).toEqual(["channel", "permission", "pending"]);
    expect(report).toEqual({ status: "synced", armed: 0, cancelled: 0, kept: plan.length, pending: plan.length });
  });

  it("re-arms one moved row and does not breathe on its neighbours", async () => {
    const items = [row(), ...neighbours(3)];
    const { device, calls, cancelled, armed } = fakeDevice({ pending: asPending(planAlerts(items)) });
    await syncScheduleAlerts(device, items.map((i) => (i.id === "it-1" ? { ...i, remindBeforeMinutes: 0 } : i)));
    expect(cancelled).toEqual([remindNotificationId(1, 1)]);
    expect(armed).toEqual([]);
    expect(calls.filter((c) => c === "arm")).toEqual([]);
  });

  it("cancels both bells of a row the schedule no longer holds", async () => {
    const withRow = [row(), ...neighbours(2)];
    const { device, cancelled, armed } = fakeDevice({ pending: asPending(planAlerts(withRow)) });
    const report = await syncScheduleAlerts(device, neighbours(2));
    expect(cancelled).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(armed).toEqual([]);
    expect(report).toMatchObject({ status: "synced", armed: 0, cancelled: 2, kept: 2, pending: 2 });
  });

  it("leaves the pomodoro and the test bell ringing while it works", async () => {
    const held: PendingLocalNotificationSchema[] = [
      ...asPending(planAlerts([row()])),
      { id: RESERVED_NOTIFICATION_IDS.pomodoro, title: "Pomodoro", body: "Nghỉ 5 phút" },
      { id: RESERVED_NOTIFICATION_IDS.test, title: "Kiểm tra", body: "Thông báo thử" },
    ];
    const { device, cancelled } = fakeDevice({ pending: held });
    const report = await syncScheduleAlerts(device, [row({ remindBeforeMinutes: 0 })]);
    expect(cancelled).not.toContain(RESERVED_NOTIFICATION_IDS.pomodoro);
    expect(cancelled).not.toContain(RESERVED_NOTIFICATION_IDS.test);
    expect(cancelled).toEqual([remindNotificationId(1, 1)]);
    expect(report).toMatchObject({ status: "synced", kept: 1 });
  });

  it("writes nothing and says why when the device refuses to show notifications", async () => {
    const { device, calls, cancelled, armed } = fakeDevice({ granted: false });
    const report = await syncScheduleAlerts(device, [row()]);
    expect(report).toEqual({ status: "denied" });
    expect(cancelled).toEqual([]);
    expect(armed).toEqual([]);
    expect(calls).toEqual(["channel", "permission"]);
  });

  it("writes nothing on a device that cannot ring, which is what a browser preview is", async () => {
    const { device, calls } = fakeDevice({ native: false });
    expect(await syncScheduleAlerts(device, [row()])).toEqual({ status: "unsupported" });
    expect(calls).toEqual([]);
  });

  it("reports the numbers the diff produced and not a claim about them", async () => {
    const plan = planAlerts([row(), ...neighbours(2)]);
    const { device } = fakeDevice({ pending: asPending(plan) });
    const report = await syncScheduleAlerts(device, [
      row({ startTime: "08:00", endTime: "08:45" }),
      ...neighbours(2),
      row({ id: "it-9", slotNumber: 9, title: "Mục mới" }),
    ]);
    expect(report).toEqual({ status: "synced", armed: 4, cancelled: 2, kept: 2, pending: 6 });
  });

  it("hands every armed bell the one channel the app owns", async () => {
    const { device, armed } = fakeDevice();
    await syncScheduleAlerts(device, SAMPLE_ITEMS);
    expect(armed.length).toBeGreaterThan(0);
    expect(armed.every((bell) => bell.channelId === ALERT_CHANNEL_ID)).toBe(true);
    expect(armed.some((bell) => bell.id === RESERVED_NOTIFICATION_IDS.test)).toBe(false);
    expect(armed.some((bell) => bell.id === RESERVED_NOTIFICATION_IDS.pomodoro)).toBe(false);
  });

  it("arms a full sample week without ever asking the device to clear itself", async () => {
    const { device, armed } = fakeDevice();
    const report = await syncScheduleAlerts(device, SAMPLE_ITEMS);
    expect(report).toMatchObject({ status: "synced", armed: planAlerts(SAMPLE_ITEMS).length, pending: 53 });
    expect(new Set(armed.map((bell) => bell.id)).size).toBe(armed.length);
  });
});

describe("the arming module cannot fall back to the naive reset", () => {
  const source = readFileSync(new URL("./notifications.ts", import.meta.url), "utf8");
  /* Prose in this module is allowed to name a number the arithmetic must not carry, so the id laws read the
     code lines only. The `cancelAll` law is scored against the whole file: a comment about the naive reset
     is harmless, and a call to it is not. */
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

  it("never names the call that would silence a running pomodoro", () => {
    expect(source).not.toContain("cancelAll");
    expect(source).not.toContain("removeAllDeliveredNotifications");
  });

  it("writes the channel name once, at the constant every call reads", () => {
    expect(source.match(/tempinum-alerts/g)).toHaveLength(1);
  });

  it("leaves the id arithmetic in the two modules that own it", () => {
    expect(code).not.toMatch(/\b1000 \+ /);
    expect(code.match(/\b999\b|\b950\b/g)).toBeNull();
  });

  it("labels the channel with the word the app already uses for alerts", () => {
    expect(ALERT_CHANNEL_LABEL).toBe("Báo thức");
  });
});

describe("the test bell the device checklist starts from", () => {
  const EPOCH = 1_767_225_600_000;

  it("rings the reserved test id a few seconds out, once, on the app channel", async () => {
    const { device, armed, cancelled } = fakeDevice();
    expect(await armTestAlert(device, EPOCH)).toEqual({ status: "armed" });
    expect(cancelled).toEqual([]);
    expect(armed).toHaveLength(1);
    expect(armed[0]).toMatchObject({ id: RESERVED_NOTIFICATION_IDS.test, channelId: ALERT_CHANNEL_ID });
    expect(armed[0].schedule?.at?.getTime()).toBe(EPOCH + TEST_ALERT_DELAY_SECONDS * 1000);
    expect(armed[0].schedule?.on).toBeUndefined();
    expect(armed[0].schedule?.every).toBeUndefined();
  });

  it("keeps its delay in the sentence that promises it", () => {
    expect(TEST_ALERT_DELAY_SECONDS).toBe(5);
  });

  it("refuses to answer that it armed when the device says no", async () => {
    const denied = fakeDevice({ granted: false });
    expect(await armTestAlert(denied.device, EPOCH)).toEqual({ status: "denied" });
    expect(denied.armed).toEqual([]);

    const offline = fakeDevice({ native: false });
    expect(await armTestAlert(offline.device, EPOCH)).toEqual({ status: "unsupported" });
    expect(offline.calls).toEqual([]);
  });
});

describe("the screens ask the device instead of announcing a result", () => {
  /* Both buttons used to push a sentence they invented on the spot. No node test renders a screen, so the
     law is scored on the source: the composition root has to reach the arming module, and a component that
     carries its own copy of the channel name or the delay can drift from what the device is told. */
  const app = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
  const panel = readFileSync(new URL("./components/SettingsPanel.tsx", import.meta.url), "utf8");

  it("presses the calls that reach the device", () => {
    expect(app).toContain("syncScheduleAlerts(alertsOnDevice, items)");
    expect(app).toContain("armTestAlert(alertsOnDevice)");
  });

  it("shows the channel and the delay from the constants that use them", () => {
    expect(app).not.toContain("tempinum-alerts");
    expect(panel).not.toContain("tempinum-alerts");
    expect(panel).toContain("{ALERT_CHANNEL_ID}");
    expect(panel).toContain("{TEST_ALERT_DELAY_SECONDS}");
  });
});
