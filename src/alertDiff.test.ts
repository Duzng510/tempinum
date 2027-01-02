import { describe, expect, it } from "vitest";
import {
  MAX_ALARMS_PER_DAY,
  MAX_ITEMS,
  MAX_SLOT_NUMBER,
  RESERVED_NOTIFICATION_IDS,
  notificationId,
} from "./store.ts";
import { remindNotificationId } from "./notifications.ts";
import { SAMPLE_ITEMS, applyTemplate } from "./templates.ts";
import { diffAlerts, planAlerts } from "./alertDiff.ts";
import type { AlertEntry, PlannedAlert } from "./alertDiff.ts";
import type { Item } from "./types.ts";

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

/** What the device reports back as already armed. The arming module (`src/notifications.ts`) builds
    these out of `LocalNotifications.pending()`; the extra fields a planned entry carries are not needed here. */
function armed(over: Partial<AlertEntry> & { id: number }): AlertEntry {
  return { weekday: 1, minuteOfDay: 360, title: "Chạy bộ buổi sáng", body: "06:00–06:45", ...over };
}

/** The same bell as `armed`, seen as something the schedule wants armed. */
function planned(over: Partial<PlannedAlert> & { id: number }): PlannedAlert {
  return {
    weekday: 1,
    minuteOfDay: 360,
    title: "Chạy bộ buổi sáng",
    body: "06:00–06:45",
    itemId: "it-1",
    slotNumber: 1,
    bell: "start",
    ...over,
  };
}

function ids(entries: readonly { id: number }[]): number[] {
  return entries.map((e) => e.id);
}

/** Rows that belong to no row under test, all on Monday and none of them reminding — the neighbours a
    diff must leave alone while it works on one row. */
function neighbours(count: number, firstSlot = 2): Item[] {
  return Array.from({ length: count }, (_, i) =>
    row({
      id: `nb-${firstSlot + i}`,
      slotNumber: firstSlot + i,
      title: `Mục ${firstSlot + i}`,
      remindBeforeMinutes: 0,
    }),
  );
}

describe("what a schedule asks the device to arm", () => {
  it("arms one bell per row per day, plus a remind bell when the row asks for one", () => {
    const plan = planAlerts([row()]);
    expect(plan).toHaveLength(2);
    const [start, remind] = plan;
    expect(start).toMatchObject({
      id: notificationId(1, 1),
      itemId: "it-1",
      slotNumber: 1,
      weekday: 1,
      minuteOfDay: 360,
      bell: "start",
      title: "Chạy bộ buổi sáng",
    });
    expect(remind).toMatchObject({
      id: remindNotificationId(1, 1),
      weekday: 1,
      minuteOfDay: 350,
      bell: "remind",
    });
  });

  it("arms nothing for a row whose alarm is off or that repeats on no day", () => {
    expect(planAlerts([row({ enabled: false })])).toEqual([]);
    expect(planAlerts([row({ daysOfWeek: [] })])).toEqual([]);
  });

  it("counts a day listed twice in the row as one day", () => {
    expect(ids(planAlerts([row({ daysOfWeek: [1, 1, 1] })]))).toEqual([
      notificationId(1, 1),
      remindNotificationId(1, 1),
    ]);
  });

  it("rings a remind that crosses midnight on the day before, under the row's own id", () => {
    const plan = planAlerts([row({ startTime: "00:05", endTime: "00:45", remindBeforeMinutes: 10 })]);
    const [start, remind] = plan;
    expect(start).toMatchObject({ weekday: 1, minuteOfDay: 5 });
    expect(remind).toMatchObject({ id: remindNotificationId(1, 1), weekday: 0, minuteOfDay: 1435 });
  });

  it("hands the two bells of a row on all seven days fourteen different ids", () => {
    const plan = planAlerts([row({ daysOfWeek: [0, 1, 2, 3, 4, 5, 6] })]);
    expect(plan).toHaveLength(14);
    expect(new Set(ids(plan)).size).toBe(14);
  });

  it("carries the text a bell is shown with", () => {
    const [start, remind] = planAlerts([row()]);
    expect(start.body).toBe("06:00–06:45");
    expect(remind.body).toBe("Trước 10p · 06:00");
  });
});

describe("sync by diff leaves what already matches", () => {
  it("does nothing at all when the device already holds the plan", () => {
    const plan = planAlerts([row(), ...neighbours(4)]);
    const diff = diffAlerts(plan, plan);
    expect(diff.schedule).toEqual([]);
    expect(diff.cancel).toEqual([]);
    expect(diff.unchanged).toEqual(ids(plan));
    expect(diff.pendingAfter).toBe(plan.length);
  });

  it("re-arms only the bells of the row whose time moved", () => {
    const items = [row(), ...neighbours(4)];
    const before = planAlerts(items);
    const after = planAlerts(items.map((i) => (i.id === "it-1" ? { ...i, startTime: "07:30" } : i)));
    const diff = diffAlerts(after, before);
    expect(diff.cancel).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(ids(diff.schedule)).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(diff.schedule.map((e) => e.minuteOfDay)).toEqual([450, 440]);
    expect(diff.unchanged).toEqual(ids(before).filter((id) => !diff.cancel.includes(id)));
    expect(diff.unchanged).toHaveLength(4);
  });

  it("re-arms a renamed row but not one whose note changed", () => {
    const base = planAlerts([row()]);
    const renamed = diffAlerts(planAlerts([row({ title: "Đi bơi" })]), base);
    expect(renamed.cancel).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(renamed.schedule.map((e) => e.title)).toEqual(["Đi bơi", "Đi bơi"]);

    const noted = diffAlerts(planAlerts([row({ note: "Đổi chỗ khác rồi." })]), base);
    expect(noted.schedule).toEqual([]);
    expect(noted.cancel).toEqual([]);
  });

  it("re-arms the bell whose text moved, even when its minute did not", () => {
    const plain = { remindBeforeMinutes: 0 };
    const before = planAlerts([row(plain)]);
    const diff = diffAlerts(planAlerts([row({ ...plain, endTime: "07:30" })]), before);
    expect(diff.cancel).toEqual([notificationId(1, 1)]);
    expect(diff.schedule.map((e) => e.body)).toEqual(["06:00–07:30"]);
    expect(diff.pendingAfter).toBe(1);
  });

  it("cancels both bells of a deleted row and touches no other id", () => {
    const before = planAlerts([row(), ...neighbours(4)]);
    const diff = diffAlerts(planAlerts(neighbours(4)), before);
    expect(diff.cancel).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(diff.schedule).toEqual([]);
    expect(diff.unchanged).toHaveLength(4);
    expect(diff.pendingAfter).toBe(4);
  });

  it("drops only the remind bell when a reminder is set to zero", () => {
    const before = planAlerts([row()]);
    const diff = diffAlerts(planAlerts([row({ remindBeforeMinutes: 0 })]), before);
    expect(diff.cancel).toEqual([remindNotificationId(1, 1)]);
    expect(diff.schedule).toEqual([]);
    expect(diff.unchanged).toEqual([notificationId(1, 1)]);
  });

  it("adds only the remind bell when a row that had none gains a reminder", () => {
    const before = planAlerts([row({ remindBeforeMinutes: 0 })]);
    const diff = diffAlerts(planAlerts([row()]), before);
    expect(diff.schedule.map((e) => e.bell)).toEqual(["remind"]);
    expect(diff.cancel).toEqual([]);
    expect(diff.unchanged).toEqual([notificationId(1, 1)]);
  });

  it("moves both bells when a row changes the day it repeats on", () => {
    const before = planAlerts([row()]);
    const diff = diffAlerts(planAlerts([row({ daysOfWeek: [3] })]), before);
    expect(diff.cancel).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(diff.unchanged).toEqual([]);
    expect(ids(diff.schedule)).toEqual([notificationId(1, 3), remindNotificationId(1, 3)]);
    expect(diff.pendingAfter).toBe(2);
  });

  it("reaches a fixed point: a diff that was applied leaves nothing further to sync", () => {
    const before = planAlerts([row(), ...neighbours(2)]);
    const after = planAlerts([
      row({ startTime: "08:00", endTime: "08:45" }),
      neighbours(2)[0],
      row({ id: "it-9", slotNumber: 9, title: "Mục mới" }),
    ]);
    const first = diffAlerts(after, before);
    expect(first.schedule.length).toBeGreaterThan(0);
    /* The moved row's two bells plus the neighbour the new list dropped — and only the row that kept its
       bell at its old minute is left alone. */
    expect(first.cancel).toEqual([notificationId(1, 1), remindNotificationId(1, 1), notificationId(3, 1)]);
    expect(first.unchanged).toEqual([notificationId(2, 1)]);

    const deviceAfterSync = [...before.filter((e) => !first.cancel.includes(e.id)), ...first.schedule];
    const second = diffAlerts(after, deviceAfterSync);
    expect(second.schedule).toEqual([]);
    expect(second.cancel).toEqual([]);
    expect(second.unchanged).toHaveLength(after.length);
  });
});

describe("the diff refuses to touch bells it does not own", () => {
  it("never cancels the reserved pomodoro and test ids", () => {
    const pomodoro = armed({ id: RESERVED_NOTIFICATION_IDS.pomodoro, title: "Pomodoro", body: "Nghỉ 5 phút" });
    const test = armed({ id: RESERVED_NOTIFICATION_IDS.test, title: "Kiểm tra", body: "Thông báo thử" });
    const diff = diffAlerts(planAlerts([row()]), [pomodoro, test]);
    expect(diff.cancel).toEqual([]);
    expect(diff.reserved).toEqual([RESERVED_NOTIFICATION_IDS.pomodoro, RESERVED_NOTIFICATION_IDS.test]);
    expect(ids(diff.schedule)).toEqual([notificationId(1, 1), remindNotificationId(1, 1)]);
    expect(diff.pendingAfter).toBe(2);
  });

  it("leaves a reserved id out of the count it reports as the plan", () => {
    const plan = planAlerts([row()]);
    const diff = diffAlerts(plan, [...plan, armed({ id: RESERVED_NOTIFICATION_IDS.pomodoro })]);
    expect(diff.schedule).toEqual([]);
    expect(diff.cancel).toEqual([]);
    expect(diff.unchanged).toEqual(ids(plan));
    expect(diff.pendingAfter).toBe(plan.length);
  });
});

describe("a bell is compared on every field it is armed from", () => {
  /* The plan the device is handed always carries its time inside the bell text, so a field compared only
     through that text would stop mattering the day the wording changes. These two feed the diff a device
     state that differs in one field alone, which is what the comparison is actually for. */
  it("re-arms when the minute moved under unchanged text", () => {
    const diff = diffAlerts([planned({ id: 1011, minuteOfDay: 400 })], [armed({ id: 1011 })]);
    expect(diff.cancel).toEqual([1011]);
    expect(diff.unchanged).toEqual([]);
    expect(diff.schedule.map((e) => e.minuteOfDay)).toEqual([400]);
  });

  it("re-arms when the ringing day moved under unchanged text", () => {
    const diff = diffAlerts([planned({ id: 2011, weekday: 0, bell: "remind" })], [armed({ id: 2011 })]);
    expect(diff.cancel).toEqual([2011]);
    expect(diff.unchanged).toEqual([]);
    expect(diff.schedule.map((e) => e.weekday)).toEqual([0]);
  });
});

describe("how many bells a booked schedule can hold", () => {
  it("plans 50 rows x 7 days x 2 bells = 700 different ids for a fully booked week", () => {
    const booked = Array.from({ length: MAX_ITEMS }, (_, i) =>
      row({ id: `bk-${i}`, slotNumber: i, daysOfWeek: [0, 1, 2, 3, 4, 5, 6] }),
    );
    const plan = planAlerts(booked);
    expect(plan).toHaveLength(MAX_ALARMS_PER_DAY * 7);
    expect(new Set(ids(plan)).size).toBe(700);
    expect(diffAlerts(plan, []).pendingAfter).toBe(700);
  });

  /** Hand-counted from the eight seeded rows: a bell per enabled row per day it repeats on, plus the
      remind bell where `remindBeforeMinutes` is not zero. No row here reminds across midnight. */
  it("arms the sample schedule with the bells its rows ask for, inside the per-day ceiling", () => {
    const plan = planAlerts(SAMPLE_ITEMS);
    const perDay = [0, 1, 2, 3, 4, 5, 6].map((day) => plan.filter((e) => e.weekday === day).length);
    expect(plan).toHaveLength(53);
    expect(perDay).toEqual([2, 9, 11, 7, 11, 9, 4]);
    expect(new Set(ids(plan)).size).toBe(53);
    for (const count of perDay) expect(count).toBeLessThanOrEqual(MAX_ALARMS_PER_DAY);
  });

  it("stays inside the per-day ceiling with both timetables and every free slot filled", () => {
    const student = applyTemplate([], "student");
    const worker = applyTemplate(student.status === "applied" ? student.items : [], "worker");
    if (student.status !== "applied" || worker.status !== "applied") {
      throw new Error(`expected both timetables to apply, got ${student.status} / ${worker.status}`);
    }
    const booked = [
      ...worker.items,
      ...Array.from({ length: MAX_ITEMS - worker.items.length }, (_, i) =>
        row({ id: `pad-${i}`, slotNumber: i + worker.items.length, daysOfWeek: [0, 1, 2, 3, 4, 5, 6] }),
      ),
    ];
    expect(booked).toHaveLength(MAX_ITEMS);
    expect(new Set(booked.map((i) => i.slotNumber)).size).toBe(MAX_ITEMS);

    const plan = planAlerts(booked);
    expect(new Set(ids(plan)).size).toBe(plan.length);
    for (let weekday = 0; weekday <= 6; weekday += 1) {
      expect(plan.filter((e) => e.weekday === weekday).length).toBeLessThanOrEqual(MAX_ALARMS_PER_DAY);
    }
    expect(MAX_SLOT_NUMBER).toBe(49);
    expect(Math.max(...ids(plan))).toBe(remindNotificationId(MAX_SLOT_NUMBER, 6));
  });
});
