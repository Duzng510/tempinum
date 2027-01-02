import { lowestFree, newId } from "./store.ts";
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

/** A template bloc repeats on every day of the week, which is the whole point of a timetable. */
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/**
 * Apply a timetable the way §6 defines it: **append**. The rows already on the device keep their
 * `slotNumber`, and therefore keep the alert IDs armed for them, because a renumbered row would have
 * its old alert firing under a name the schedule no longer knows. Only the incoming rows look for a
 * free number, and they take the lowest one available.
 *
 * The reminder lead stays at zero — the same opening value `src/components/ItemSheet.tsx` uses — because
 * a timetable cannot know how early its owner wants to be told.
 */
export function applyTemplate(existing: Item[], key: TemplateKey): Item[] {
  const taken = new Set(existing.map((item) => item.slotNumber));
  const appended: Item[] = [];

  for (const bloc of TEMPLATES[key]) {
    const slotNumber = lowestFree(taken);
    taken.add(slotNumber);
    appended.push({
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
    });
  }

  return [...existing, ...appended];
}
