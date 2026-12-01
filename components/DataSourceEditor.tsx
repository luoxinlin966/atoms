"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getEditableTable,
  writeEditableTable,
  type DataProfile,
} from "@/lib/profile-data";
import { useI18n } from "@/components/I18nProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  data: string;
  onChange: (next: string) => void;
  disabled?: boolean;
};

function blankRow(profile: DataProfile): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const f of profile.fields) {
    row[f.name] = f.kind === "number" ? "" : f.samples[0] ?? "";
  }
  return row;
}

export function DataSourceEditor({ data, onChange, disabled }: Props) {
  const { t } = useI18n();
  const parsed = useMemo(() => getEditableTable(data), [data]);
  const [rows, setRows] = useState<Record<string, unknown>[]>(
    () => parsed?.rows ?? [],
  );
  const [draft, setDraft] = useState(data);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  useEffect(() => {
    const next = getEditableTable(data);
    setRows(next?.rows ?? []);
    setDraft(data);
  }, [data]);

  const commit = (nextRows: Record<string, unknown>[]) => {
    if (!parsed) return;
    const written = writeEditableTable(data, nextRows, parsed.profile);
    if (written == null) return;
    setRows(nextRows);
    rowsRef.current = nextRows;
    onChange(written);
  };

  if (!parsed) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-500">{t.dataSourceNonTable}</p>
        <Textarea
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          className="min-h-[320px] rounded-2xl font-mono text-xs"
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={disabled || draft === data}
            onClick={() => onChange(draft)}
          >
            {t.saveDataSource}
          </Button>
        </div>
      </div>
    );
  }

  const { profile } = parsed;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-zinc-800">{t.dataSource}</p>
          <p className="text-[11px] text-zinc-400">
            {profile.format.toUpperCase()}
            {profile.rowCount != null ? ` · ${rows.length} ${t.rowsUnit}` : ""}
            {profile.notes[0] ? ` · ${profile.notes[0]}` : ""}
          </p>
        </div>
        <Button
          size="sm"
          disabled={disabled}
          onClick={() => commit([blankRow(profile), ...rows])}
        >
          {t.addRow}
        </Button>
      </div>

      <div className="overflow-auto rounded-2xl border border-[var(--hairline)] bg-white">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="border-b border-[var(--hairline)] bg-zinc-50 text-left text-[11px] uppercase tracking-wide text-zinc-400">
              {profile.fields.map((f) => (
                <th key={f.name} className="px-3 py-2.5 font-medium">
                  {f.name}
                  <span className="ml-1 font-normal normal-case text-zinc-300">
                    {f.kind}
                  </span>
                </th>
              ))}
              <th className="w-16 px-3 py-2.5 font-medium">{t.actions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-t border-[var(--hairline)]"
              >
                {profile.fields.map((f) => (
                  <td key={f.name} className="px-2 py-1.5">
                    {f.kind === "boolean" ? (
                      <select
                        disabled={disabled}
                        className="h-8 w-full rounded-lg border border-zinc-200 px-2 text-xs"
                        value={
                          row[f.name] === true || row[f.name] === "true"
                            ? "true"
                            : row[f.name] === false || row[f.name] === "false"
                              ? "false"
                              : ""
                        }
                        onChange={(e) => {
                          const next = rows.map((r, i) =>
                            i === rowIndex
                              ? { ...r, [f.name]: e.target.value }
                              : r,
                          );
                          commit(next);
                        }}
                      >
                        <option value="">—</option>
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    ) : (
                      <Input
                        disabled={disabled}
                        type={f.kind === "number" ? "number" : "text"}
                        value={row[f.name] == null ? "" : String(row[f.name])}
                        className="h-8 rounded-lg border-zinc-200 text-xs"
                        onChange={(e) => {
                          const val = e.target.value;
                          setRows((prev) => {
                            const next = prev.map((r, i) =>
                              i === rowIndex ? { ...r, [f.name]: val } : r,
                            );
                            rowsRef.current = next;
                            return next;
                          });
                        }}
                        onBlur={() => commit(rowsRef.current)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                      />
                    )}
                  </td>
                ))}
                <td className="px-2 py-1.5">
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={disabled}
                    className="text-zinc-400 hover:text-red-600"
                    onClick={() =>
                      commit(rows.filter((_, i) => i !== rowIndex))
                    }
                  >
                    {t.deleteRow}
                  </Button>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td
                  colSpan={profile.fields.length + 1}
                  className="px-4 py-10 text-center text-xs text-zinc-400"
                >
                  {t.dataSourceEmpty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
