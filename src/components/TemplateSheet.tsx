import type { TemplateBloc, TemplateKey } from "../types.ts";
import { MOCK_BUCKET_LABELS, MOCK_TEMPLATES, slotDotClass, toMin } from "../mock.ts";
import { Icons } from "./icons.tsx";

type Props = {
  open: boolean;
  templateKey: TemplateKey;
  onKey: (key: TemplateKey) => void;
  onClose: () => void;
  onApply: (blocks: TemplateBloc[]) => void;
};

const TABS: [TemplateKey, string][] = [
  ["student", "Sinh viên (12 · 5 chuông)"],
  ["worker", "Người đi làm (12 · 4 chuông)"],
];

type Row = { kind: "start" | "cont"; b: TemplateBloc };

export function TemplateSheet({ open, templateKey, onKey, onClose, onApply }: Props) {
  const blocks = MOCK_TEMPLATES[templateKey];

  return (
    <div className={`sheet-backdrop fixed inset-0 z-40 bg-black/40 flex flex-col justify-end ${open ? "open" : ""}`}>
      <div className="sheet-panel rounded-t-[28px] max-h-[88%] flex flex-col border-t border-outline-variant shadow-2xl">
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-9 h-1 rounded-full bg-surface-highest" />
        </div>
        <div className="px-5 pb-2 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-[16px] font-bold text-on-surface">Thời gian biểu mẫu</h2>
            <p className="text-[11px] text-on-surface-variant">Giờ minh hoạ chờ chủ dự án chốt · Chỉ nối thêm</p>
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
                className={`py-2 rounded-lg text-[11.5px] font-semibold transition ${
                  key === templateKey ? "bg-surface-lowest text-primary shadow-sm" : "text-on-surface-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto app-scroll px-5 pb-3 space-y-3">
          {MOCK_BUCKET_LABELS.map((bucket) => {
            const rows = blocks.flatMap((b): Row[] => {
              const start = toMin(b.startTime);
              const end = toMin(b.endTime);
              if (start >= bucket.startMin && start < bucket.endMin) return [{ kind: "start" as const, b }];
              if (start < bucket.startMin && end > bucket.startMin) return [{ kind: "cont" as const, b }];
              return [];
            });
            if (rows.length === 0) return null;
            return (
              <div key={bucket.label} className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">{bucket.label}</div>
                {rows.map(({ kind, b }, i) =>
                  kind === "cont" ? (
                    <div key={i} className="pl-3 py-1 text-[11px] italic text-on-surface-variant border-l-2 border-dashed border-outline-variant">
                      {b.title} · kéo dài đến {b.endTime}
                    </div>
                  ) : (
                    <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-low border border-outline-variant text-[12px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${slotDotClass(b.colorId)}`} />
                        <span className="font-medium text-on-surface truncate">{b.title}</span>
                      </div>
                      <span className="flex items-center gap-1 shrink-0 tabular-nums text-[11px] text-on-surface-variant">
                        {b.startTime}–{b.endTime}
                        {b.enabled && <span className="text-primary">{Icons.bell}</span>}
                      </span>
                    </div>
                  ),
                )}
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-outline-variant shrink-0">
          <button type="button" onClick={() => onApply(blocks)} className="w-full py-3 rounded-full bg-primary text-on-primary text-sm font-semibold active:scale-[0.98] transition">
            Áp dụng (nối thêm vào lịch)
          </button>
        </div>
      </div>
    </div>
  );
}
