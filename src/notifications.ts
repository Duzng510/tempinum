import { Capacitor } from "@capacitor/core";
import { LocalNotifications, Weekday } from "@capacitor/local-notifications";
import type { LocalNotificationSchema, PendingLocalNotificationSchema } from "@capacitor/local-notifications";
import { diffAlerts, planAlerts } from "./alertDiff.ts";
import type { AlertEntry, PlannedAlert } from "./alertDiff.ts";
import { RESERVED_NOTIFICATION_IDS, notificationId } from "./store.ts";
import type { Item } from "./types.ts";

/** The channel every alert travels on. API 26+ drops a notification with no exception when its channel
    was never created, so the name exists once here instead of as a literal at each scheduling call. */
export const ALERT_CHANNEL_ID = "tempinum-alerts";

/** What the channel is called where the owner manages it, in the Android notification settings. */
export const ALERT_CHANNEL_LABEL = "Báo thức";

/** `notificationId` names a (slot, weekday) pair, but one row can arm two bells on a day: the one at
    `startTime` and the one `remindBeforeMinutes` earlier. Both through the same function get the same id,
    and the bell written second silently replaces the first. The offset puts the remind bell in a range the
    start band cannot reach — `2000..2496` against `1000..1496`, with the reserved `999`/`950` below both. */
export const REMIND_ID_OFFSET = 1000;

/** How far ahead the test bell rings, so the sentence that promises it reads this number and not its own. */
export const TEST_ALERT_DELAY_SECONDS = 5;

const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const MS_PER_SECOND = 1000;

/** The schedule counts days Sunday first; the plugin arms with its own weekday values, which start at one.
    Spelled as the enum instead of `+ 1` so a day cannot drift by one without a test naming it. */
const WEEKDAYS_BY_INDEX = [
  Weekday.Sunday,
  Weekday.Monday,
  Weekday.Tuesday,
  Weekday.Wednesday,
  Weekday.Thursday,
  Weekday.Friday,
  Weekday.Saturday,
] as const;

const INDEX_BY_WEEKDAY = new Map<Weekday, number>(WEEKDAYS_BY_INDEX.map((day, index) => [day, index]));

export function remindNotificationId(slotNumber: number, weekday: number): number {
  return notificationId(slotNumber, weekday) + REMIND_ID_OFFSET;
}

/** The slice of a device the arming code asks of it. Everything below is arithmetic over this port, which is
    what lets the whole sync law run in node; `alertsOnDevice` is the one binding that reaches the plugin. */
export type AlertDevice = {
  /** False on a browser preview, where the plugin answers every call with an empty success and no bell ever
      rings, so a sync there must say so instead of reporting that the schedule agrees. */
  readonly supportsAlerts: boolean;
  createChannel(): Promise<void>;
  requestPermission(): Promise<boolean>;
  readPending(): Promise<PendingLocalNotificationSchema[]>;
  cancel(ids: readonly number[]): Promise<void>;
  arm(bells: readonly LocalNotificationSchema[]): Promise<void>;
};

export type AlertSyncReport =
  | { readonly status: "unsupported" }
  | { readonly status: "denied" }
  | {
      readonly status: "synced";
      readonly armed: number;
      readonly cancelled: number;
      readonly kept: number;
      readonly pending: number;
    };

export type AlertArmReport = { readonly status: "unsupported" | "denied" | "armed" };

/** A bell of the schedule as the device is asked to arm it. The ringing day comes from the entry, not from
    the row, because a reminder whose lead crosses midnight belongs to the evening before. The plugin keeps
    an `on` match ringing by itself, so a weekly bell needs no re-arming from the app and no repeat flag. */
export function bellSpec(entry: PlannedAlert): LocalNotificationSchema {
  const day = WEEKDAYS_BY_INDEX[entry.weekday];
  if (day === undefined) throw new Error(`bell ${entry.id} has no weekday ${entry.weekday} to arm on`);
  return {
    id: entry.id,
    title: entry.title,
    body: entry.body,
    channelId: ALERT_CHANNEL_ID,
    schedule: {
      on: {
        weekday: day,
        hour: Math.floor(entry.minuteOfDay / MINUTES_PER_HOUR),
        minute: entry.minuteOfDay % MINUTES_PER_HOUR,
        second: 0,
      },
      allowWhileIdle: true,
    },
  };
}

/** What the device says it holds, read as the shape the diff compares against. A bell whose time the device
    cannot show is given a day and a minute no schedule can name, so the diff cancels it and arms it again
    rather than trusting a bell it is blind to. */
export function pendingToArmed(list: readonly PendingLocalNotificationSchema[]): AlertEntry[] {
  return list.map((entry) => {
    const on = entry.schedule?.on;
    const weekday = on?.weekday === undefined ? -1 : INDEX_BY_WEEKDAY.get(on.weekday) ?? -1;
    const hour = on?.hour;
    const minute = on?.minute;
    const tellsTime = hour !== undefined && minute !== undefined &&
      hour >= 0 && hour < HOURS_PER_DAY && minute >= 0 && minute < MINUTES_PER_HOUR;
    return {
      id: entry.id,
      weekday,
      minuteOfDay: tellsTime ? hour * MINUTES_PER_HOUR + minute : -1,
      title: entry.title,
      body: entry.body,
    };
  });
}

/** Bring the device to the schedule: read what it holds, write only what moved, and cancel what moved
    before arming it again, so an id is never left holding a bell the schedule no longer wants. */
export async function syncScheduleAlerts(device: AlertDevice, items: readonly Item[]): Promise<AlertSyncReport> {
  if (!device.supportsAlerts) return { status: "unsupported" };
  if (!(await openAlerts(device))) return { status: "denied" };

  const diff = diffAlerts(planAlerts(items), pendingToArmed(await device.readPending()));
  if (diff.cancel.length > 0) await device.cancel(diff.cancel);
  if (diff.schedule.length > 0) await device.arm(diff.schedule.map((entry) => bellSpec(entry)));

  return {
    status: "synced",
    armed: diff.schedule.length,
    cancelled: diff.cancel.length,
    kept: diff.unchanged.length,
    pending: diff.pendingAfter,
  };
}

/** The bell the device checklist listens for, on the id the contract reserves for it. A bell, not a bell per
    week: the checklist wants to hear one ring a few seconds after the press, on any day. */
export async function armTestAlert(device: AlertDevice, now: number = Date.now()): Promise<AlertArmReport> {
  if (!device.supportsAlerts) return { status: "unsupported" };
  if (!(await openAlerts(device))) return { status: "denied" };
  await device.arm([
    {
      id: RESERVED_NOTIFICATION_IDS.test,
      title: "Tempinum",
      body: "Thông báo thử",
      channelId: ALERT_CHANNEL_ID,
      schedule: { at: new Date(now + TEST_ALERT_DELAY_SECONDS * MS_PER_SECOND) },
    },
  ]);
  return { status: "armed" };
}

/** The channel has to exist before a bell travels on it, and the permission has to be granted before the
    device shows anything. Both are asked once, at the head of every write, because neither is durable: a
    revoked grant and a cleared app storage both come back as silent alerts. */
async function openAlerts(device: AlertDevice): Promise<boolean> {
  await device.createChannel();
  return device.requestPermission();
}

/** The one place the plugin is reached. `importance` is high and the bell vibrates because an alert that
    cannot wake its owner is not an alert; the exactness the plugin asks for by default is what the
    `USE_EXACT_ALARM` declaration in the manifest is for. */
export const alertsOnDevice: AlertDevice = {
  supportsAlerts: Capacitor.isNativePlatform(),
  createChannel: () =>
    LocalNotifications.createChannel({
      id: ALERT_CHANNEL_ID,
      name: ALERT_CHANNEL_LABEL,
      importance: 4,
      vibration: true,
    }),
  requestPermission: async () => (await LocalNotifications.requestPermissions()).display === "granted",
  readPending: async () => (await LocalNotifications.getPending()).notifications,
  cancel: (ids) => LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) }),
  arm: async (bells) => {
    await LocalNotifications.schedule({ notifications: [...bells] });
  },
};
