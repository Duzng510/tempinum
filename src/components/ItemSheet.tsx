import { useEffect, useState, type FormEvent } from "react";
import type { Item } from "../types.ts";
import { LIMITS, notificationId } from "../store.ts";
import { DAY_LABELS, MONDAY_FIRST, remindText, toMin } from "../time.ts";
import { SLOT_NAMES, slotDotClass } from "../theme.ts";
import { Icons } from "./icons.tsx";

export type ItemDraft = Omit<Item, "id" | "slotNumber">;

type Props = {
  open: boolean;
  item: Item | null;
  slotNumber: number;
  defaultDay: number;
  dev: boolean;
  onClose: () => void;
  onSave: (draft: ItemDraft) => void;
  onDelete: () => void;
};

const FIELD =
  "w-full rounded-xl px-3 py-2 t-body bg-surface-low text-on-surface border border-outline-variant focus:outline-none focus:border-primary";

function initial(item: Item | null, defaultDay: number) {
  return {
    title: item?.title ?? "",
    days: new Set(item ? item.daysOfWeek : [defaultDay]),
    start: item?.startTime ?? "08:00",
    end: item?.endTime ?? "09:30",
    remind: String(item?.remindBeforeMinutes ?? 0),
    group: item?.group ?? "",
    colorId: item?.colorId ?? 0,
    note: item?.note ?? "",
    enabled: item?.enabled ?? true,
  };
}

export function ItemSheet({ open, item, slotNumber, defaultDay, dev, onClose, onSave, onDelete }: Props) {
  const [form, setForm] = useState(() => initial(item, defaultDay));
  const [titleErr, setTitleErr] = useState("");
  const [dayErr, setDayErr] = useState("");
  const [timeErr, setTimeErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm(initial(item, defaultDay));
    setTitleErr("");
    setDayErr("");
    setTimeErr("");
  }, [open, item, defaultDay]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const firstDay = form.days.size ? Math.min(...form.days) : 0;
  const notifId = notificationId(slotNumber, firstDay);

  function submit(e: FormEvent) {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setTitleErr("Vui lòng nhập tiêu đề.");
      return;
    }
    if (title.length > LIMITS.title) {
      setTitleErr(`Tiêu đề tối đa ${LIMITS.title} ký tự.`);
      return;
    }
    /* Each error line answers for its own field, so it is cleared right after the field passes. Grouped at the
       end, a line stays on screen accusing a field the reader already fixed. */
    setTitleErr("");
    if (form.days.size === 0) {
      setDayErr("Hãy chọn ít nhất 1 ngày lặp.");
      return;
    }
    setDayErr("");
    /* The same rule `validateItem` enforces, read here so the sheet says why instead of swallowing the save.
       A row that crosses midnight is two rows: one slot, two bells, one window each. */
    if (toMin(form.end) <= toMin(form.start)) {
      setTimeErr("Giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }
    setTimeErr("");
    onSave({
      title,
      daysOfWeek: [...form.days].sort((a, b) => a - b),
      startTime: form.start || "08:00",
      endTime: form.end || "09:00",
      remindBeforeMinutes: Math.max(0, Math.min(1439, Number(form.remind) || 0)),
      note: form.note.trim().slice(0, LIMITS.note),
      enabled: form.enabled,
      colorId: form.colorId,
      group: form.group.trim().slice(0, LIMITS.group),
    });
  }

  return (
    <div
      className={`sheet-backdrop fixed inset-0 z-40 bg-black/40 flex flex-col justify-end ${open ? "open" : ""}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="sheet-panel rounded-t-[28px] max-h-[92%] flex flex-col border-t border-outline-variant shadow-2xl">
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-9 h-1 rounded-full bg-surface-highest" />
        </div>
        <div className="px-5 pb-2 flex items-center justify-between shrink-0">
          <h2 className="t-heading font-bold text-on-surface">{item ? "Chỉnh sửa mục lịch" : "Thêm mục lịch mới"}</h2>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center">
            {Icons.close}
          </button>
        </div>

        <form noValidate onSubmit={submit} className="overflow-y-auto app-scroll px-5 pb-5 space-y-3">
          <div>
            <div className="flex justify-between t-label mb-1">
              <label htmlFor="f-title" className="font-semibold text-on-surface">Tiêu đề</label>
              <span className="tabular-nums text-on-surface-variant">{form.title.length}/{LIMITS.title}</span>
            </div>
            <input
              id="f-title"
              type="text"
              className={FIELD}
              placeholder="Ví dụ: Học tiếng Anh TOEIC"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
            />
            {titleErr && <p className="t-meta text-error mt-1">{titleErr}</p>}
          </div>

          <div>
            <div className="t-label font-semibold text-on-surface mb-1.5">Thứ lặp lại</div>
            {/* Monday first, like the day strip on the schedule screen, while each button still toggles its
                own getDay() index so a selection reaches the data contract unchanged. */}
            <div className="flex items-center justify-between gap-1">
              {MONDAY_FIRST.map((i) => (
                <button
                  key={i}
                  type="button"
                  data-fd={i}
                  onClick={() => {
                    const next = new Set(form.days);
                    if (next.has(i)) next.delete(i);
                    else next.add(i);
                    set("days", next);
                  }}
                  className={`w-9 h-9 rounded-full t-meta font-bold transition ${
                    form.days.has(i) ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {DAY_LABELS[i]}
                </button>
              ))}
            </div>
            {dayErr && <p className="t-meta text-error mt-1">{dayErr}</p>}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="f-start" className="block t-label font-semibold text-on-surface mb-1">Bắt đầu</label>
              <input id="f-start" type="time" className={`${FIELD} tabular-nums`} value={form.start} onChange={(e) => set("start", e.target.value)} />
            </div>
            <div>
              <label htmlFor="f-end" className="block t-label font-semibold text-on-surface mb-1">Kết thúc</label>
              <input id="f-end" type="time" className={`${FIELD} tabular-nums`} value={form.end} onChange={(e) => set("end", e.target.value)} />
            </div>
          </div>
          {timeErr && <p className="t-meta text-error mt-1">{timeErr}</p>}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="f-remind" className="block t-label font-semibold text-on-surface mb-1">Nhắc trước (phút)</label>
              <input
                id="f-remind"
                type="number"
                min={0}
                max={1439}
                className={`${FIELD} tabular-nums`}
                value={form.remind}
                onChange={(e) => set("remind", e.target.value)}
              />
              <div className="t-meta text-on-surface-variant mt-0.5">{remindText(form.remind || 0)}</div>
            </div>
            <div>
              <div className="flex justify-between t-label mb-1">
                <label htmlFor="f-group" className="font-semibold text-on-surface">Nhóm</label>
                <span className="tabular-nums text-on-surface-variant">{form.group.length}/{LIMITS.group}</span>
              </div>
              <input id="f-group" type="text" className={FIELD} placeholder="Để trống = chưa phân loại" value={form.group} onChange={(e) => set("group", e.target.value)} />
            </div>
          </div>

          <div>
            <div className="t-label font-semibold text-on-surface mb-1.5">Màu pastel (colorId 0–7)</div>
            <div className="flex items-center justify-between gap-1.5">
              {SLOT_NAMES.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  title={name}
                  onClick={() => set("colorId", i)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition ${
                    form.colorId === i ? "scale-110 border-on-surface" : "border-transparent"
                  } ${slotDotClass(i)}`}
                >
                  {form.colorId === i && <span className="w-2 h-2 rounded-full bg-white" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between t-label mb-1">
              <label htmlFor="f-note" className="font-semibold text-on-surface">Ghi chú</label>
              <span className="tabular-nums text-on-surface-variant">{form.note.length}/{LIMITS.note}</span>
            </div>
            <textarea id="f-note" rows={2} className={`${FIELD} resize-none`} value={form.note} onChange={(e) => set("note", e.target.value)} />
          </div>

          {dev && (
            <div className="rounded-xl px-3 py-2 bg-surface-low border border-outline-variant flex items-center justify-between t-meta">
              <span className="text-on-surface-variant">Công thức ID thông báo</span>
              <code className="font-semibold text-primary tabular-nums">1000 + {slotNumber}×10 + {firstDay} = {notifId}</code>
            </div>
          )}

          <label className="flex items-center justify-between p-2.5 rounded-xl bg-surface-low border border-outline-variant cursor-pointer">
            <span className="t-label font-semibold text-on-surface">Bật báo thức Android</span>
            <input type="checkbox" className="w-4 h-4 accent-primary" checked={form.enabled} onChange={(e) => set("enabled", e.target.checked)} />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            {item && (
              <button type="button" onClick={onDelete} className="px-4 py-2.5 rounded-full t-label font-semibold bg-error-container text-on-error-container">
                Xoá
              </button>
            )}
            <div className="flex items-center gap-2 ml-auto">
              <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-full t-label font-semibold bg-surface-container text-on-surface-variant">
                Huỷ
              </button>
              <button type="submit" className="px-5 py-2.5 rounded-full t-label font-semibold bg-primary text-on-primary">
                Lưu mục
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
