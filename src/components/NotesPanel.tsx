import { useState, type FormEvent } from "react";
import type { Note } from "../types.ts";
import { LIMITS } from "../store.ts";
import { sortNotes } from "../notes.ts";
import { fmtStamp } from "../time.ts";
import { Icons } from "./icons.tsx";

export type NoteDraft = { text: string; pinned: boolean };

type Props = {
  notes: Note[];
  /** Set while the stored notes could not be read; the bytes stay on the device until a write repairs them. */
  corruptKey: string | null;
  dev: boolean;
  onSave: (draft: NoteDraft, id: string | null) => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
};

export function NotesPanel({ notes, corruptKey, dev, onSave, onTogglePin, onDelete }: Props) {
  const [query, setQuery] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<NoteDraft>({ text: "", pinned: false });
  const [err, setErr] = useState("");

  const q = query.trim().toLowerCase();
  /* The order is the one the key and the export file use too, so a note cannot sit in a different place
     on the screen than it does in the backup. */
  const visible = sortNotes(notes.filter((n) => !q || n.text.toLowerCase().includes(q)));

  function open(note: Note | null) {
    setEditingId(note?.id ?? null);
    setDraft({ text: note?.text ?? "", pinned: note?.pinned ?? false });
    setErr("");
    setSheetOpen(true);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.text.trim();
    if (!text) {
      setErr("Ghi chú rỗng không thể lưu.");
      return;
    }
    if (text.length > LIMITS.note) {
      setErr(`Tối đa ${LIMITS.note} ký tự.`);
      return;
    }
    onSave({ text, pinned: draft.pinned }, editingId);
    setSheetOpen(false);
  }

  return (
    <section className="h-full flex flex-col">
      <header className="px-4 pt-1.5 pb-2 flex items-center justify-between bg-surface shrink-0">
        <div>
          <h1 className="t-title font-bold text-on-surface">Ghi chú</h1>
          <p className="t-body text-on-surface-variant">{visible.length} ghi chú · ghim lên đầu</p>
        </div>
        <button
          type="button"
          onClick={() => open(null)}
          className="h-9 px-3.5 rounded-full bg-primary text-on-primary t-label font-semibold flex items-center gap-1 active:scale-[0.97] transition"
        >
          {Icons.plusSm}
          <span>Tạo mới</span>
        </button>
      </header>

      <div className="px-4 pb-2 shrink-0">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">{Icons.search}</span>
          <input
            type="search"
            placeholder="Tìm ghi chú..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-low border border-outline-variant t-body text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary transition"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain app-scroll px-4 pb-6 space-y-2.5">
        {corruptKey && (
          <div className="rounded-2xl p-3 bg-warning-container text-on-warning-container border border-warning/25">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0 text-warning">{Icons.alert}</span>
              <div className="t-body min-w-0">
                <div className="font-bold">Dữ liệu ghi chú có phần bị hỏng</div>
                <p className="mt-0.5 opacity-90">
                  Đang hiển thị các ghi chú còn đọc được. Dữ liệu gốc vẫn được giữ trên máy và tự động lưu
                  nối lại khi bạn thực hiện thao tác chỉnh sửa.
                  {dev && <code className="block break-all mt-1">khoá: {corruptKey}</code>}
                </p>
              </div>
            </div>
          </div>
        )}
        {visible.length === 0 ? (
          <div className="rounded-2xl p-6 text-center bg-surface-low border border-dashed border-outline t-label text-on-surface-variant">
            {q ? "Không tìm thấy ghi chú phù hợp." : "Chưa có ghi chú nào. Bấm “Ghi chú mới” để thêm."}
          </div>
        ) : (
          visible.map((n) => (
            <div key={n.id} className={`m3-card rounded-2xl p-3.5 space-y-2 ${n.pinned ? "!border-primary/40 bg-primary-container/25" : ""}`}>
              <p className="t-body text-on-surface whitespace-pre-wrap break-words">{n.text}</p>
              <div className="flex items-center justify-between t-meta text-on-surface-variant">
                <span className="tabular-nums">
                  {n.pinned && <span className="text-primary font-semibold">Đã ghim · </span>}
                  {fmtStamp(n.updatedAt)}
                </span>
                <div className="flex items-center gap-0.5">
                  <button type="button" title="Ghim" onClick={() => onTogglePin(n.id)} className={`p-1.5 rounded-full hover:bg-surface-container ${n.pinned ? "text-primary" : ""}`}>
                    {Icons.pin}
                  </button>
                  <button type="button" title="Sửa" onClick={() => open(n)} className="p-1.5 rounded-full hover:bg-surface-container">
                    {Icons.edit}
                  </button>
                  <button type="button" title="Xoá" onClick={() => onDelete(n.id)} className="p-1.5 rounded-full hover:bg-surface-container text-error">
                    {Icons.trash}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div
        className={`sheet-backdrop fixed inset-0 z-40 bg-black/40 flex flex-col justify-end ${sheetOpen ? "open" : ""}`}
        aria-hidden={!sheetOpen}
        inert={!sheetOpen}
      >
        <div className="sheet-panel rounded-t-[28px] max-h-[75%] flex flex-col border-t border-outline-variant shadow-2xl">
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-9 h-1 rounded-full bg-surface-highest" />
          </div>
          <div className="px-5 pb-2 flex items-center justify-between">
            <h2 className="t-heading font-bold text-on-surface">{editingId ? "Chỉnh sửa ghi chú" : "Ghi chú mới"}</h2>
            <button type="button" onClick={() => setSheetOpen(false)} className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center">
              {Icons.close}
            </button>
          </div>
          <form noValidate onSubmit={submit} className="px-5 pb-5 space-y-3">
            <div>
              <div className="flex justify-between t-label mb-1">
                <span className="font-semibold text-on-surface">Nội dung</span>
                <span className="tabular-nums text-on-surface-variant">{draft.text.length}/{LIMITS.note}</span>
              </div>
              <textarea
                rows={5}
                placeholder="Viết ghi chú nhanh (tối đa 500 ký tự)..."
                value={draft.text}
                onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
                className="w-full rounded-xl p-3 t-body bg-surface-low text-on-surface border border-outline-variant focus:outline-none focus:border-primary resize-none"
              />
              {err && <p className="t-meta text-error mt-1">{err}</p>}
            </div>
            <label className="flex items-center gap-2 t-label font-medium text-on-surface cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-primary"
                checked={draft.pinned}
                onChange={(e) => setDraft((d) => ({ ...d, pinned: e.target.checked }))}
              />
              <span>Ghim lên đầu danh sách</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSheetOpen(false)} className="px-4 py-2 rounded-full t-label font-semibold bg-surface-container text-on-surface-variant">
                Huỷ
              </button>
              <button type="submit" className="px-5 py-2 rounded-full t-label font-semibold bg-primary text-on-primary">
                Lưu ghi chú
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
