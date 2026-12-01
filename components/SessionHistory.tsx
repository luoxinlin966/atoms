"use client";

import { Trash2 } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";

export type SessionListItem = {
  id: string;
  title: string;
  summary: string | null;
  createdAt: string;
  updatedAt: string;
};

type Props = {
  sessions: SessionListItem[];
  activeId: string | null;
  loading?: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRefresh?: () => void;
};

function formatTime(iso: string) {
  try {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  } catch {
    return "";
  }
}

export function SessionHistory({
  sessions,
  activeId,
  loading,
  onSelect,
  onDelete,
  onRefresh,
}: Props) {
  const { t } = useI18n();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
          {t.sessions}
        </p>
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            className="text-[11px] text-zinc-400 hover:text-zinc-700"
          >
            {t.refresh}
          </button>
        ) : null}
      </div>

      {loading ? (
        <p className="text-xs text-zinc-400">{t.loading}</p>
      ) : sessions.length === 0 ? (
        <p className="text-xs text-zinc-400">{t.noSessions}</p>
      ) : (
        <ul className="max-h-56 space-y-1 overflow-y-auto">
          {sessions.map((s) => {
            const active = s.id === activeId;
            return (
              <li
                key={s.id}
                className={`group flex items-start gap-1 rounded-xl px-2 py-2 transition ${
                  active
                    ? "bg-zinc-100 ring-1 ring-zinc-200/80"
                    : "hover:bg-zinc-50"
                }`}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => onSelect(s.id)}
                >
                  <div
                    className={`truncate text-xs font-medium ${
                      active ? "text-zinc-900" : "text-zinc-700"
                    }`}
                  >
                    {s.title}
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-400">
                    {formatTime(s.updatedAt)}
                    {s.summary ? ` · ${s.summary.slice(0, 24)}` : ""}
                  </div>
                </button>
                <button
                  type="button"
                  title={t.deleteSession}
                  aria-label={t.deleteSession}
                  className="mt-0.5 shrink-0 rounded-md p-1 text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-200/70 hover:text-zinc-600"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(t.deleteConfirm(s.title))) onDelete(s.id);
                  }}
                >
                  <Trash2 className="size-3.5" strokeWidth={1.75} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
