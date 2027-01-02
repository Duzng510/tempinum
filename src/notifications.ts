import { notificationId } from "./store.ts";

/** The channel every alert travels on. API 26+ drops a notification with no exception when its channel
    was never created, so the name exists once here instead of as a literal at each scheduling call. */
export const ALERT_CHANNEL_ID = "tempinum-alerts";

/** `notificationId` names a (slot, weekday) pair, but one row can arm two bells on a day: the one at
    `startTime` and the one `remindBeforeMinutes` earlier. Both through the same function get the same id,
    and the bell written second silently replaces the first. The offset puts the remind bell in a range the
    start band cannot reach — `2000..2496` against `1000..1496`, with the reserved `999`/`950` below both. */
export const REMIND_ID_OFFSET = 1000;

export function remindNotificationId(slotNumber: number, weekday: number): number {
  return notificationId(slotNumber, weekday) + REMIND_ID_OFFSET;
}
