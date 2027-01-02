import type { Item, Note, PomodoroDay } from "./types.ts";

/** The screen mock: every value the UI shows before the real datastore exists, and no logic. */

/** The clock, the day labels, the two timetables and the day parts moved to the modules the contract
    names for them. The screens still read this file until they are rewired, so the names are handed on
    rather than copied — a copy would be a second owner of one fact. */
export { DAY_LABELS, dayRangeLabel, remindText, toMin } from "./time.ts";
export { TEMPLATES as MOCK_TEMPLATES } from "./templates.ts";
export { DAY_PARTS as MOCK_BUCKET_LABELS } from "./templateBuckets.ts";

export const MOCK_LIMITS = { title: 120, note: 500, group: 24 } as const;

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export const MOCK_TOAST = {
  max: 3,
  ttlMs: 6000,
  dismissRatio: 1 / 3,
  flickVelPxPerMs: 0.45,
  guardPx: 8,
  minResumeMs: 600,
} as const;

/* getDay() indexes listed Monday first, so the day strip and the item sheet's own picker cannot drift
   apart. A selection still travels as the real getDay() number the data contract stores. */
export const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

export const SLOT_NAMES = [
  "Xanh trời",
  "Xanh ngọc",
  "Xanh lá dịu",
  "Vàng hổ phách",
  "San hô",
  "Oải hương",
  "Hồng mận",
  "Xám xanh",
] as const;

/** `src/index.css` owns the hexes as `.slot-N` / `.slot-N-dot`, so a component only builds a
    class name and never a colour. */
export const slotClass = (colorId: number) => `slot-${clampSlot(colorId)}`;
export const slotDotClass = (colorId: number) => `slot-${clampSlot(colorId)}-dot`;

function clampSlot(colorId: number) {
  return Math.min(7, Math.max(0, Number.isFinite(colorId) ? colorId : 0));
}

/** One colour everywhere a group label appears, hashed independently of the row's `colorId`. */
export function groupSlotFor(label: string): number {
  let h = 0;
  for (const ch of String(label || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 8;
}

export const MOCK_ITEMS: Item[] = [
  { id: "it-1", slotNumber: 1, title: "Chạy bộ buổi sáng", daysOfWeek: [1, 2, 3, 4, 5], startTime: "06:00", endTime: "06:45", remindBeforeMinutes: 5, note: "Khởi động kỹ trước khi chạy.", enabled: true, colorId: 2, group: "Sức khỏe" },
  { id: "it-2", slotNumber: 2, title: "Cấu trúc dữ liệu & Giải thuật", daysOfWeek: [1, 2, 3, 4, 5], startTime: "07:30", endTime: "09:00", remindBeforeMinutes: 10, note: "Ôn cây nhị phân và đồ thị.", enabled: true, colorId: 0, group: "Học tập" },
  { id: "it-3", slotNumber: 3, title: "Học tiếng Anh TOEIC", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startTime: "09:30", endTime: "11:00", remindBeforeMinutes: 0, note: "Nghe Part 3 & 4.", enabled: true, colorId: 3, group: "Học tập" },
  { id: "it-4", slotNumber: 4, title: "Code dự án backend", daysOfWeek: [1, 2, 4, 5], startTime: "14:00", endTime: "16:30", remindBeforeMinutes: 10, note: "Hoàn thiện API và kiểm thử RLS.", enabled: true, colorId: 5, group: "Dự án" },
  { id: "it-5", slotNumber: 5, title: "Tập gym (Push)", daysOfWeek: [2, 4, 6], startTime: "17:30", endTime: "18:45", remindBeforeMinutes: 15, note: "Ngực, vai, tay sau.", enabled: true, colorId: 4, group: "Sức khỏe" },
  { id: "it-6", slotNumber: 6, title: "Đọc tài liệu SQL", daysOfWeek: [1, 2, 3, 4, 5], startTime: "19:30", endTime: "20:30", remindBeforeMinutes: 0, note: "Trigger & RLS policies.", enabled: true, colorId: 1, group: "Dự án" },
  { id: "it-7", slotNumber: 7, title: "Chạy bộ cuối tuần", daysOfWeek: [5, 6, 0], startTime: "07:00", endTime: "08:00", remindBeforeMinutes: 10, note: "Đang tạm tắt để nghỉ phục hồi.", enabled: false, colorId: 2, group: "Sức khỏe" },
  { id: "it-8", slotNumber: 8, title: "Ôn bài & nghỉ ngơi", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startTime: "21:30", endTime: "22:15", remindBeforeMinutes: 0, note: "Chuẩn bị lịch cho ngày mai.", enabled: true, colorId: 6, group: "Cá nhân" },
];

export const MOCK_NOTES: Note[] = [
  { id: "n-1", text: "Nhớ đo thời gian thực của allowWhileIdle trên máy Android thật khi Doze bật qua đêm trước khi đóng P2.", createdAt: Date.now() - DAY_MS * 2, updatedAt: Date.now() - DAY_MS * 2 - HOUR_MS * 3, pinned: true },
  { id: "n-2", text: "Cần xác nhận lại 12 khung giờ gốc của hai thời gian biểu mẫu Sinh viên và Người đi làm.", createdAt: Date.now() - DAY_MS, updatedAt: Date.now() - HOUR_MS * 6, pinned: false },
  { id: "n-3", text: "Tài liệu ôn tập SQL: generated column được tính trước table CHECK nên cần kiểm tra jsonb_typeof.", createdAt: Date.now() - HOUR_MS * 6, updatedAt: Date.now() - HOUR_MS * 6, pinned: false },
];

/** Device-local `YYYY-MM-DD`, newest last — the seven columns of the mini bar chart. */
export function mockPomodoroDays(): Record<string, PomodoroDay> {
  const minutes = [25, 50, 75, 25, 0, 100, 50];
  const days: Record<string, PomodoroDay> = {};
  const now = new Date();
  minutes.forEach((m, i) => {
    const d = new Date(now.getTime() - (minutes.length - 1 - i) * DAY_MS);
    days[localDateKey(d)] = { sessions: Math.round(m / 25), minutes: m };
  });
  return days;
}

export function localDateKey(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export const MOCK_POMODORO = {
  presetMinutes: 25,
  phase: "focus" as const,
  cycle: 2,
  sessions: 2,
  minutes: 50,
  alertId: 950,
};

/** The archive key the corrupt banner names when the stored bytes could not be decoded. */
export const MOCK_CORRUPT_KEY = "tempinum:v2:items:corrupt:1766985240000";

export function fmtStamp(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const WEEKDAY_FULL = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export function headerDateLine(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${WEEKDAY_FULL[d.getDay()]}, ${p(d.getDate())}/${p(d.getMonth() + 1)}`;
}

export function clockStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** The schedule state a screenshot run asks for; the app itself cannot reach `empty` or `corrupt`
    until the real datastore exists. */
export type DataMode = "filled" | "empty" | "corrupt";

export const MOCK_DATA_MODE: DataMode = (() => {
  const q = new URLSearchParams(window.location.search).get("mock");
  return q === "empty" || q === "corrupt" ? q : "filled";
})();

/** Notification ids, storage keys and the export schema number are diagnostics, not product copy.
    They stay reachable for a verification run behind `?dev=1` and leave with this file. */
export const DEV_INFO = new URLSearchParams(window.location.search).get("dev") === "1";
