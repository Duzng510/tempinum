import { lowestFree, MAX_ITEMS, newId } from "./store.ts";
import type { Item, TemplateBloc, TemplateKey } from "./types.ts";

/** The two built-in timetables (`docs/SPEC.md` §6). The times come from the pinned prototype at
    `docs/ui/prototype.html:923-949`, which is also where the 12 + 12 bloc count and the 5 + 4 bell
    flags the sheet's own tab labels print come from. */
export const TEMPLATES: Record<TemplateKey, TemplateBloc[]> = {
  student: [
    { title: "Thức dậy & vệ sinh cá nhân", startTime: "05:30", endTime: "06:00", enabled: true, colorId: 2, group: "Cá nhân" },
    { title: "Tập thể dục buổi sáng", startTime: "06:00", endTime: "06:45", enabled: false, colorId: 1, group: "Sức khỏe" },
    { title: "Ăn sáng & xem bài giảng", startTime: "06:45", endTime: "07:30", enabled: false, colorId: 3, group: "Cá nhân" },
    { title: "Học trên lớp / Tự học sâu", startTime: "07:30", endTime: "11:30", enabled: true, colorId: 0, group: "Học tập" },
    { title: "Ăn trưa & nghỉ ngơi", startTime: "11:30", endTime: "13:00", enabled: false, colorId: 3, group: "Cá nhân" },
    { title: "Bài tập nhóm & thực hành", startTime: "13:00", endTime: "15:30", enabled: true, colorId: 5, group: "Dự án" },
    { title: "Ôn ngoại ngữ", startTime: "15:30", endTime: "17:00", enabled: false, colorId: 0, group: "Học tập" },
    { title: "Vận động chiều", startTime: "17:00", endTime: "18:30", enabled: false, colorId: 4, group: "Sức khỏe" },
    { title: "Nấu ăn & bữa tối", startTime: "18:30", endTime: "19:30", enabled: false, colorId: 3, group: "Cá nhân" },
    { title: "Tự học buổi tối (Pomodoro)", startTime: "19:30", endTime: "21:45", enabled: true, colorId: 0, group: "Học tập" },
    { title: "Đọc sách nhẹ nhàng", startTime: "21:45", endTime: "22:45", enabled: false, colorId: 6, group: "Cá nhân" },
    { title: "Tổng kết & đi ngủ", startTime: "22:45", endTime: "23:30", enabled: true, colorId: 7, group: "Cá nhân" },
  ],
  worker: [
    { title: "Thức dậy & chuẩn bị", startTime: "05:30", endTime: "06:15", enabled: true, colorId: 2, group: "Cá nhân" },
    { title: "Đi bộ / Giãn cơ", startTime: "06:15", endTime: "07:00", enabled: false, colorId: 1, group: "Sức khỏe" },
    { title: "Ăn sáng & di chuyển", startTime: "07:00", endTime: "08:00", enabled: false, colorId: 3, group: "Cá nhân" },
    { title: "Công việc sâu buổi sáng", startTime: "08:00", endTime: "11:30", enabled: true, colorId: 5, group: "Dự án" },
    { title: "Ăn trưa & nghỉ ngơi", startTime: "11:30", endTime: "13:00", enabled: false, colorId: 3, group: "Cá nhân" },
    { title: "Họp & xử lý đầu việc", startTime: "13:00", endTime: "16:00", enabled: false, colorId: 0, group: "Dự án" },
    { title: "Rà soát cuối ngày", startTime: "16:00", endTime: "17:30", enabled: true, colorId: 7, group: "Dự án" },
    { title: "Tập luyện chiều", startTime: "17:30", endTime: "19:00", enabled: false, colorId: 4, group: "Sức khỏe" },
    { title: "Bữa tối & gia đình", startTime: "19:00", endTime: "20:00", enabled: false, colorId: 3, group: "Cá nhân" },
    { title: "Học nâng cao", startTime: "20:00", endTime: "21:30", enabled: false, colorId: 0, group: "Học tập" },
    { title: "Thư giãn & đọc sách", startTime: "21:30", endTime: "22:30", enabled: false, colorId: 6, group: "Cá nhân" },
    { title: "Chuẩn bị ngủ", startTime: "22:30", endTime: "23:15", enabled: true, colorId: 7, group: "Cá nhân" },
  ],
};

/** A template bloc repeats on every day of the week, which is the whole point of a time plan. */
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/**
 * The eight rows a device that has never held a schedule is opened with, handed to `seedIfFresh` in
 * `src/store.ts`. They are the rows the reference screen was drawn with, so a first launch shows the
 * same picture `docs/ui/baseline/` holds, and they are ordinary rows a user can edit or clear.
 *
 * This is not a third template: nothing here is ever appended, and a schedule the owner cleared on
 * purpose never gets them back — `seedIfFresh` answers to the key having existed, not to the list
 * being empty.
 */
export const SAMPLE_ITEMS: Item[] = [
  { id: "it-1", slotNumber: 1, title: "Chạy bộ buổi sáng", daysOfWeek: [1, 2, 3, 4, 5], startTime: "06:00", endTime: "06:45", remindBeforeMinutes: 5, note: "Khởi động kỹ trước khi chạy.", enabled: true, colorId: 2, group: "Sức khỏe" },
  { id: "it-2", slotNumber: 2, title: "Cấu trúc dữ liệu & Giải thuật", daysOfWeek: [1, 2, 3, 4, 5], startTime: "07:30", endTime: "09:00", remindBeforeMinutes: 10, note: "Ôn cây nhị phân và đồ thị.", enabled: true, colorId: 0, group: "Học tập" },
  { id: "it-3", slotNumber: 3, title: "Học tiếng Anh TOEIC", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startTime: "09:30", endTime: "11:00", remindBeforeMinutes: 0, note: "Nghe Part 3 & 4.", enabled: true, colorId: 3, group: "Học tập" },
  { id: "it-4", slotNumber: 4, title: "Code dự án backend", daysOfWeek: [1, 2, 4, 5], startTime: "14:00", endTime: "16:30", remindBeforeMinutes: 10, note: "Hoàn thiện API và kiểm thử RLS.", enabled: true, colorId: 5, group: "Dự án" },
  { id: "it-5", slotNumber: 5, title: "Tập gym (Push)", daysOfWeek: [2, 4, 6], startTime: "17:30", endTime: "18:45", remindBeforeMinutes: 15, note: "Ngực, vai, tay sau.", enabled: true, colorId: 4, group: "Sức khỏe" },
  { id: "it-6", slotNumber: 6, title: "Đọc tài liệu SQL", daysOfWeek: [1, 2, 3, 4, 5], startTime: "19:30", endTime: "20:30", remindBeforeMinutes: 0, note: "Trigger & RLS policies.", enabled: true, colorId: 1, group: "Dự án" },
  { id: "it-7", slotNumber: 7, title: "Chạy bộ cuối tuần", daysOfWeek: [5, 6, 0], startTime: "07:00", endTime: "08:00", remindBeforeMinutes: 10, note: "Đang tạm tắt để nghỉ phục hồi.", enabled: false, colorId: 2, group: "Sức khỏe" },
  { id: "it-8", slotNumber: 8, title: "Ôn bài & nghỉ ngơi", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startTime: "21:30", endTime: "22:15", remindBeforeMinutes: 0, note: "Chuẩn bị lịch cho ngày mai.", enabled: true, colorId: 6, group: "Cá nhân" },
];

/** What pressing *Áp dụng* does. Only the first carries a schedule, so a refusal has no list that could
    be half-applied. `skipped` counts the blocs already on the device; `free` is the room left under the
    row ceiling the store owns. */
export type TemplateOutcome =
  | { status: "applied"; items: Item[]; added: number; skipped: number }
  | { status: "already-present"; skipped: number }
  | { status: "no-room"; free: number; needed: number };

/** A bloc and a row name the same appointment when all four fields agree. `daysOfWeek` is a set: the
    edit sheet builds one in Monday-first order and a template row is stored Sunday-first, so the order
    a list happens to be written in cannot be allowed to make the same seven days look like two plans. */
function sameAppointment(item: Item, bloc: TemplateBloc): boolean {
  if (item.title !== bloc.title || item.startTime !== bloc.startTime || item.endTime !== bloc.endTime) return false;
  return item.daysOfWeek.length === EVERY_DAY.length && EVERY_DAY.every((day) => item.daysOfWeek.includes(day));
}

/**
 * Applying a time plan answers with one of three things (§6): the schedule with the new rows appended,
 * the fact that the plan is already there in full, or the refusal naming the free places and how many
 * rows it still needs. A refused group is never half-written, so the caller cannot get a list at all.
 *
 * Rows already on the device are never renumbered: a row keeps its `slotNumber`, and therefore keeps the
 * alert IDs armed for it, because a renumbered row would have its old alert firing under a name the
 * schedule no longer knows. Only the incoming rows look for a free number, and they take the lowest one
 * available. The reminder lead stays at zero — the same opening value `src/components/ItemSheet.tsx`
 * uses — because a plan cannot know how early its owner wants to be told.
 */
export function applyTemplate(existing: Item[], key: TemplateKey): TemplateOutcome {
  const blocs = TEMPLATES[key];
  const fresh = blocs.filter((bloc) => !existing.some((item) => sameAppointment(item, bloc)));
  const skipped = blocs.length - fresh.length;
  if (fresh.length === 0) return { status: "already-present", skipped };

  const free = Math.max(0, MAX_ITEMS - existing.length);
  if (fresh.length > free) return { status: "no-room", free, needed: fresh.length };

  const taken = new Set(existing.map((item) => item.slotNumber));
  const appended = fresh.map((bloc) => {
    const slotNumber = lowestFree(taken);
    taken.add(slotNumber);
    return {
      id: newId(),
      slotNumber,
      title: bloc.title,
      daysOfWeek: [...EVERY_DAY],
      startTime: bloc.startTime,
      endTime: bloc.endTime,
      remindBeforeMinutes: 0,
      note: "",
      enabled: bloc.enabled,
      colorId: bloc.colorId,
      group: bloc.group,
    };
  });

  return { status: "applied", items: [...existing, ...appended], added: fresh.length, skipped };
}
