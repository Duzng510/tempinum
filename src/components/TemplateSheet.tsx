import type { TemplateKey } from "../types.ts";
import { TEMPLATES } from "../templates.ts";
import { placeBlocs } from "../templateBuckets.ts";
import { slotDotClass } from "../theme.ts";
import { Icons } from "./icons.tsx";

type Props = {
  open: boolean;
  templateKey: TemplateKey;
  onKey: (key: TemplateKey) => void;
  onClose: () => void;
  onApply: (key: TemplateKey) => void;
};

const TABS: [TemplateKey, string][] = [
  ["student", "Sinh viên (12 · 5 chuông)"],
  ["worker", "Người đi làm (12 · 4 chuông)"],
];

export function TemplateSheet({ open, templateKey, onKey, onClose, onApply }: Props) {
  /* A part with nothing in it gets no heading: the four day parts are a preview of one day, and a day
     whose blocs all sit in three of them should not show an empty fourth. */
  const parts = placeBlocs(TEMPLATES[templateKey]).filter((p) => p.rows.length > 0);

  return (
    <div
      className={`sheet-backdrop fixed inset-0 z-40 bg-black/40 flex flex-col justify-end ${open ? "open" : ""}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="sheet-panel rounded-t-[28px] max-h-[88%] flex flex-col border-t border-outline-variant shadow-2xl">
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-9 h-1 rounded-full bg-surface-highest" />
        </div>
        <div className="px-5 pb-2 flex items-center justify-between shrink-0">
          <div>
            <h2 className="t-heading font-bold text-on-surface">Thời gian biểu mẫu</h2>
            <p className="t-meta text-on-surface-variant">Giờ theo mẫu chuẩn · Chỉ nối thêm</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center">
            {Icons.close}
          </button>
        </div>

        <div className="px-5 pb-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onKey(key)}
                className={`py-2 rounded-lg t-body font-semibold transition ${
                  key === templateKey ? "bg-surface-lowest text-primary shadow-sm" : "text-on-surface-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto app-scroll px-5 pb-3 space-y-3">
          {parts.map(({ part, rows }) => (
            <div key={part.key} className="space-y-1.5">
              <div className="t-meta font-bold uppercase tracking-wide text-on-surface-variant">{part.label}</div>
              {rows.map(({ kind, bloc }, i) =>
                kind === "continuation" ? (
                  <div key={i} className="pl-3 py-1 t-meta italic text-on-surface-variant border-l-2 border-dashed border-outline-variant">
                    {bloc.title} · kéo dài đến {bloc.endTime}
                  </div>
                ) : (
                  <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-low border border-outline-variant t-body">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${slotDotClass(bloc.colorId)}`} />
                      <span className="font-medium text-on-surface truncate">{bloc.title}</span>
                    </div>
                    <span className="flex items-center gap-1 shrink-0 tabular-nums t-meta text-on-surface-variant">
                      {bloc.startTime}–{bloc.endTime}
                      {bloc.enabled && <span className="text-primary">{Icons.bell}</span>}
                    </span>
                  </div>
                ),
              )}
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-outline-variant shrink-0">
          <button type="button" onClick={() => onApply(templateKey)} className="w-full py-3 rounded-full bg-primary text-on-primary t-item font-semibold active:scale-[0.98] transition">
            Áp dụng (nối thêm vào lịch)
          </button>
        </div>
      </div>
    </div>
  );
}
