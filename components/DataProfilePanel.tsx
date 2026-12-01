"use client";

import { profileUserData } from "@/lib/profile-data";
import { useMemo } from "react";
import { useI18n } from "@/components/I18nProvider";

export function DataProfilePanel({ data }: { data: string }) {
  const { t } = useI18n();
  const profile = useMemo(() => profileUserData(data), [data]);

  if (!data.trim()) return null;

  return (
    <div className="rounded-2xl border border-[var(--hairline)] bg-white/70 p-3 text-sm">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
          Profile
        </p>
        <span className="text-[11px] text-zinc-400">
          {profile.format.toUpperCase()}
          {profile.rowCount != null ? ` · ${profile.rowCount}` : ""}
        </span>
      </div>
      {profile.notes.length ? (
        <p className="mb-2 text-[11px] text-zinc-500">{profile.notes.join("；")}</p>
      ) : null}
      {profile.fields.length ? (
        <div className="max-h-36 overflow-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-left text-zinc-400">
                <th className="py-1 pr-2 font-medium">{t.field}</th>
                <th className="py-1 pr-2 font-medium">{t.type}</th>
                <th className="py-1 font-medium">{t.nullRate}</th>
              </tr>
            </thead>
            <tbody>
              {profile.fields.map((f) => (
                <tr key={f.name} className="border-t border-[var(--hairline)]">
                  <td className="py-1.5 pr-2 font-medium text-zinc-700">
                    {f.name}
                  </td>
                  <td className="py-1.5 pr-2 text-zinc-500">{f.kind}</td>
                  <td className="py-1.5 text-zinc-500">
                    {Math.round(f.nullRate * 100)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
