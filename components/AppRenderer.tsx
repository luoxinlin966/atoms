"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AppSpec, Block, ChartBlock } from "@/lib/parse";
import { defaultColSpan, sanitizeChartOption } from "@/lib/parse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/I18nProvider";

const FILTER_ALL = "";

type Cell = string | number | boolean | null;
type TableRowsMap = Record<string, Cell[][]>;

declare global {
  interface Window {
    echarts?: {
      init: (el: HTMLElement) => {
        setOption: (option: unknown) => void;
        on: (event: string, cb: (params: { name?: string }) => void) => void;
        resize: () => void;
        dispose: () => void;
      };
    };
  }
}

function useEchartsCdn() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.echarts) {
      setReady(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-echarts-cdn="1"]',
    );
    if (existing) {
      existing.addEventListener("load", () => setReady(true));
      if (window.echarts) setReady(true);
      return;
    }
    const script = document.createElement("script");
    script.src =
      "https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js";
    script.async = true;
    script.dataset.echartsCdn = "1";
    script.onload = () => setReady(true);
    document.head.appendChild(script);
  }, []);

  return ready;
}

function textMatchesFilters(text: string, filters: string[]) {
  if (!filters.length) return true;
  return filters.some(
    (f) => f && f !== FILTER_ALL && f !== "全部" && text.includes(f),
  );
}

function rowMatchesFilter(row: Cell[], filters: string[]) {
  if (!filters.length) return true;
  return row.some((cell) => textMatchesFilters(String(cell ?? ""), filters));
}

function filterChartOption(
  option: Record<string, unknown>,
  chartType: ChartBlock["chartType"],
  filters: string[],
): Record<string, unknown> {
  if (!filters.length) return option;
  const next = { ...option };

  if (chartType === "pie") {
    const series = Array.isArray(next.series) ? [...(next.series as object[])] : [];
    next.series = series.map((s) => {
      const item = s as { data?: { name?: string; value?: unknown }[] };
      if (!Array.isArray(item.data)) return s;
      const filtered = item.data.filter((d) =>
        textMatchesFilters(String(d.name ?? ""), filters),
      );
      return { ...item, data: filtered.length ? filtered : item.data };
    });
    return next;
  }

  const xAxis = next.xAxis as { data?: unknown[] } | undefined;
  const cats = Array.isArray(xAxis?.data) ? xAxis!.data! : null;
  if (!cats) return next;

  const keep = cats
    .map((c, i) => ({ c: String(c), i }))
    .filter(({ c }) => textMatchesFilters(c, filters));
  if (!keep.length) return next;

  next.xAxis = { ...xAxis, data: keep.map((k) => cats[k.i]) };
  if (Array.isArray(next.series)) {
    next.series = (next.series as { data?: unknown[] }[]).map((s) => {
      if (!Array.isArray(s.data)) return s;
      return { ...s, data: keep.map((k) => s.data![k.i]) };
    });
  }
  return next;
}

function Surface({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "atoms-kpi h-full rounded-2xl p-4 transition hover:shadow-[0_8px_30px_rgba(9,9,11,0.04)]",
        onClick && "cursor-pointer hover:ring-1 hover:ring-zinc-300",
        className,
      )}
    >
      {children}
    </div>
  );
}

function StatBlockView({
  block,
  active,
  onFilter,
}: {
  block: Extract<Block, { type: "stat" }>;
  active: boolean;
  onFilter?: (v: string) => void;
}) {
  const { t } = useI18n();
  const clickable = Boolean(block.filterValue && onFilter);
  return (
    <Surface
      className={active ? "ring-1 ring-zinc-900" : undefined}
      onClick={
        clickable ? () => onFilter?.(block.filterValue || FILTER_ALL) : undefined
      }
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
        {block.title}
      </p>
      <div className="mt-3 text-[1.75rem] font-semibold tracking-tight text-zinc-900">
        {block.value}
      </div>
      {block.trend ? (
        <div className="mt-1 text-sm font-medium text-emerald-600">
          {block.trend}
        </div>
      ) : null}
      {clickable ? (
        <p className="mt-2 text-[10px] text-zinc-400">{t.clickToFilter}</p>
      ) : null}
    </Surface>
  );
}

function ChartBlockView({
  block,
  ready,
  filters,
  onFilter,
}: {
  block: ChartBlock;
  ready: boolean;
  filters: string[];
  onFilter: (v: string) => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || !ref.current || !window.echarts) return;
    const chart = window.echarts.init(ref.current);
    const base = sanitizeChartOption(
      block.option as Record<string, unknown>,
      block.chartType,
    );
    const option = filterChartOption(base, block.chartType, filters);
    chart.setOption({
      color: ["#2563eb", "#0d9488", "#4f46e5", "#ea580c"],
      textStyle: { fontFamily: "inherit" },
      ...option,
    });
    chart.on("click", (params) => {
      if (params.name) onFilter(params.name);
    });
    const onResize = () => chart.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.dispose();
    };
  }, [block, ready, filters, onFilter]);

  return (
    <Surface>
      <p className="mb-3 text-sm font-medium text-zinc-800">{block.title}</p>
      <div ref={ref} className="h-[280px] w-full" />
      {!ready ? (
        <p className="text-xs text-zinc-400">{t.chartLoading}</p>
      ) : (
        <p className="mt-2 text-[10px] text-zinc-400">{t.clickToFilter}</p>
      )}
    </Surface>
  );
}

function TableBlockView({
  block,
  rows,
  filters,
  onSelectRow,
}: {
  block: Extract<Block, { type: "table" }>;
  rows: Cell[][];
  filters: string[];
  onSelectRow: (row: Cell[], columns: string[]) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const pageSize = block.pageSize ?? 8;
  const searchable = block.searchable !== false;

  useEffect(() => {
    setPage(0);
  }, [filters, search, rows]);

  const processed = useMemo(() => {
    let list = rows.filter((row) => rowMatchesFilter(row, filters));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((row) =>
        row.some((cell) => String(cell ?? "").toLowerCase().includes(q)),
      );
    }
    if (sortCol != null) {
      list = [...list].sort((a, b) => {
        const av = a[sortCol] ?? "";
        const bv = b[sortCol] ?? "";
        const an = Number(av);
        const bn = Number(bv);
        let cmp = 0;
        if (!Number.isNaN(an) && !Number.isNaN(bn)) cmp = an - bn;
        else cmp = String(av).localeCompare(String(bv), "zh");
        return sortDir === "asc" ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, filters, search, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(processed.length / pageSize));
  const pageSafe = Math.min(page, totalPages - 1);
  const pageRows = processed.slice(
    pageSafe * pageSize,
    pageSafe * pageSize + pageSize,
  );

  const toggleSort = (idx: number) => {
    if (sortCol === idx) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(idx);
      setSortDir("asc");
    }
  };

  return (
    <Surface className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] px-4 py-3">
        <div>
          <p className="text-sm font-medium text-zinc-800">{block.title}</p>
          <p className="text-[10px] text-zinc-400">
            {t.rowsCount(processed.length)}
          </p>
        </div>
        {searchable ? (
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="h-8 w-40 rounded-lg text-xs"
          />
        ) : null}
      </div>
      <div className="overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-zinc-400">
              {block.columns.map((c, i) => (
                <th key={c} className="px-4 py-2.5 font-medium">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-zinc-700"
                    onClick={() => toggleSort(i)}
                    title={sortDir === "asc" ? t.sortAsc : t.sortDesc}
                  >
                    {c}
                    {sortCol === i ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, i) => (
              <tr
                key={i}
                className="cursor-pointer border-t border-[var(--hairline)] text-zinc-700 transition hover:bg-zinc-50"
                onClick={() => onSelectRow(row, block.columns)}
              >
                {row.map((cell, j) => (
                  <td key={j} className="px-4 py-2.5">
                    {cell == null ? "" : String(cell)}
                  </td>
                ))}
              </tr>
            ))}
            {!pageRows.length ? (
              <tr>
                <td
                  colSpan={block.columns.length}
                  className="px-4 py-8 text-center text-xs text-zinc-400"
                >
                  —
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-[var(--hairline)] px-4 py-2">
          <Button
            size="xs"
            variant="ghost"
            disabled={pageSafe <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            {t.prevPage}
          </Button>
          <span className="text-[11px] text-zinc-400">
            {t.pageOf(pageSafe + 1, totalPages)}
          </span>
          <Button
            size="xs"
            variant="ghost"
            disabled={pageSafe >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          >
            {t.nextPage}
          </Button>
        </div>
      ) : null}
    </Surface>
  );
}

function InsightBlockView({
  block,
}: {
  block: Extract<Block, { type: "insight" }>;
}) {
  return (
    <Surface className="bg-gradient-to-br from-sky-50 to-white">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-sky-700/70">
        {block.title}
      </p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-700">
        {block.text}
      </p>
    </Surface>
  );
}

function FormBlockView({
  block,
  onSubmitRow,
}: {
  block: Extract<Block, { type: "form" }>;
  onSubmitRow: (tableId: string, values: Record<string, string>) => void;
}) {
  const { t } = useI18n();
  const [values, setValues] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  return (
    <Surface>
      <p className="mb-4 text-sm font-medium text-zinc-800">{block.title}</p>
      <div className="space-y-3">
        {block.fields.map((f) => (
          <label key={f.name} className="block space-y-1.5 text-sm">
            <span className="text-xs text-zinc-500">{f.label}</span>
            {f.inputType === "select" ? (
              <select
                className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm"
                value={values[f.name] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [f.name]: e.target.value }))
                }
              >
                <option value="">{t.pleaseSelect}</option>
                {(f.options || []).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                type={f.inputType === "number" ? "number" : "text"}
                placeholder={f.placeholder}
                value={values[f.name] ?? ""}
                className="rounded-xl"
                onChange={(e) =>
                  setValues((v) => ({ ...v, [f.name]: e.target.value }))
                }
              />
            )}
          </label>
        ))}
        <Button
          size="sm"
          onClick={() => {
            if (block.targetTableId) {
              onSubmitRow(block.targetTableId, values);
              setToast(t.submitOk);
              setValues({});
              setTimeout(() => setToast(null), 2000);
            } else {
              setToast(JSON.stringify(values, null, 2));
            }
          }}
        >
          {block.submitLabel || t.submit}
        </Button>
        {toast ? (
          <pre className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700">
            {toast}
          </pre>
        ) : null}
      </div>
    </Surface>
  );
}

function FilterBlockView({
  block,
  values,
  onToggle,
  onClear,
}: {
  block: Extract<Block, { type: "filter" }>;
  values: string[];
  onToggle: (v: string) => void;
  onClear: () => void;
}) {
  const { t } = useI18n();
  const options = [FILTER_ALL, ...block.options];
  return (
    <Surface>
      <p className="mb-3 text-sm font-medium text-zinc-800">{block.title}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active =
            o === FILTER_ALL ? values.length === 0 : values.includes(o);
          return (
            <button
              key={o || "__all__"}
              type="button"
              onClick={() =>
                o === FILTER_ALL || o === "全部" ? onClear() : onToggle(o)
              }
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition",
                active
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200",
              )}
            >
              {o === FILTER_ALL ? t.all : o}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-zinc-400">
        {t.fieldDot}
        {block.field}
        {" · "}
        {t.filterMultiHint}
      </p>
    </Surface>
  );
}

function SparklineBlockView({
  block,
  ready,
}: {
  block: Extract<Block, { type: "sparkline" }>;
  ready: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || !ref.current || !window.echarts) return;
    const chart = window.echarts.init(ref.current);
    chart.setOption({
      color: ["#2563eb"],
      grid: { left: 0, right: 0, top: 8, bottom: 0 },
      xAxis: {
        type: "category",
        show: false,
        data: block.data.map((_, i) => i),
      },
      yAxis: { type: "value", show: false },
      series: [
        {
          type: "line",
          data: block.data,
          smooth: true,
          symbol: "none",
          areaStyle: { opacity: 0.12 },
          lineStyle: { width: 2 },
        },
      ],
    });
    const onResize = () => chart.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.dispose();
    };
  }, [block, ready]);

  return (
    <Surface>
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
        {block.title}
      </p>
      <div className="mt-2 text-xl font-semibold tracking-tight text-zinc-900">
        {block.value}
      </div>
      {block.trend ? (
        <div className="text-xs font-medium text-emerald-600">{block.trend}</div>
      ) : null}
      <div ref={ref} className="mt-2 h-14 w-full" />
    </Surface>
  );
}

function MapBlockView({
  block,
  filters,
  onFilter,
}: {
  block: Extract<Block, { type: "map" }>;
  filters: string[];
  onFilter: (v: string) => void;
}) {
  const { t } = useI18n();
  const max = Math.max(...block.points.map((p) => Number(p.value) || 1), 1);
  return (
    <Surface>
      <p className="mb-4 text-sm font-medium text-zinc-800">{block.title}</p>
      <div className="space-y-3">
        {block.points.map((p) => {
          const w = Math.round(((Number(p.value) || 1) / max) * 100);
          const active = filters.includes(p.name);
          return (
            <button
              key={p.name}
              type="button"
              className={cn(
                "w-full space-y-1.5 rounded-xl p-2 text-left transition",
                active ? "bg-zinc-900 text-white" : "hover:bg-zinc-50",
              )}
              onClick={() => onFilter(p.name)}
            >
              <div className="flex justify-between text-sm">
                <span className={cn("font-medium", active ? "text-white" : "text-zinc-800")}>
                  {p.name}
                </span>
                <span className={active ? "text-zinc-300" : "text-zinc-400"}>
                  {p.value ?? ""}
                </span>
              </div>
              <div
                className={cn(
                  "h-1.5 rounded-full",
                  active ? "bg-white/20" : "bg-zinc-100",
                )}
              >
                <div
                  className={cn(
                    "h-1.5 rounded-full",
                    active ? "bg-white" : "bg-sky-500",
                  )}
                  style={{ width: `${w}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[10px] text-zinc-400">{t.clickToFilter}</p>
    </Surface>
  );
}

function blockColClass(span: 3 | 4 | 6 | 8 | 12) {
  if (span === 3) return "md:col-span-3";
  if (span === 4) return "md:col-span-4";
  if (span === 6) return "md:col-span-6";
  if (span === 8) return "md:col-span-8";
  return "md:col-span-12";
}

function initTableRows(spec: AppSpec): TableRowsMap {
  const map: TableRowsMap = {};
  for (const b of spec.blocks) {
    if (b.type === "table") map[b.id] = b.rows.map((r) => [...r]);
  }
  return map;
}

export function AppRenderer({ spec }: { spec: AppSpec }) {
  const { t } = useI18n();
  const ready = useEchartsCdn();
  const [filters, setFilters] = useState<string[]>([]);
  const [tableRows, setTableRows] = useState<TableRowsMap>(() =>
    initTableRows(spec),
  );
  const [detail, setDetail] = useState<{
    columns: string[];
    row: Cell[];
  } | null>(null);

  useEffect(() => {
    setTableRows(initTableRows(spec));
    setFilters([]);
    setDetail(null);
  }, [spec]);

  const clearFilters = () => setFilters([]);

  const toggleFilter = (v: string) => {
    if (!v || v === FILTER_ALL || v === "全部") {
      clearFilters();
      return;
    }
    setFilters((prev) =>
      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v],
    );
  };

  const appendRow = (tableId: string, values: Record<string, string>) => {
    const table = spec.blocks.find(
      (b): b is Extract<Block, { type: "table" }> =>
        b.type === "table" && b.id === tableId,
    );
    if (!table) return;
    const form = spec.blocks.find(
      (b): b is Extract<Block, { type: "form" }> =>
        b.type === "form" && b.targetTableId === tableId,
    );
    // fields 顺序对齐 columns；否则按 label/name 匹配列
    const ordered: Cell[] =
      form && form.fields.length === table.columns.length
        ? form.fields.map((f) => values[f.name] ?? "")
        : table.columns.map((col) => {
            if (values[col] != null && values[col] !== "") return values[col];
            const field = form?.fields.find(
              (f) => f.label === col || f.name === col,
            );
            return field ? values[field.name] ?? "" : "";
          });

    setTableRows((prev) => ({
      ...prev,
      [tableId]: [...(prev[tableId] || table.rows), ordered],
    }));
  };

  return (
    <div className="relative mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 md:text-3xl">
          {spec.title}
        </h2>
        {spec.summary ? (
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-500">
            {spec.summary}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {spec.blocks
          .filter((block) => block.type !== "form")
          .map((block) => (
          <div key={block.id} className={blockColClass(defaultColSpan(block))}>
            {block.type === "stat" ? (
              <StatBlockView
                block={block}
                active={Boolean(
                  block.filterValue && filters.includes(block.filterValue),
                )}
                onFilter={toggleFilter}
              />
            ) : null}
            {block.type === "chart" ? (
              <ChartBlockView
                block={block}
                ready={ready}
                filters={filters}
                onFilter={toggleFilter}
              />
            ) : null}
            {block.type === "table" ? (
              <TableBlockView
                block={block}
                rows={tableRows[block.id] || block.rows}
                filters={filters}
                onSelectRow={(row, columns) => setDetail({ row, columns })}
              />
            ) : null}
            {block.type === "insight" ? (
              <InsightBlockView block={block} />
            ) : null}
            {block.type === "filter" ? (
              <FilterBlockView
                block={block}
                values={filters}
                onToggle={toggleFilter}
                onClear={clearFilters}
              />
            ) : null}
            {block.type === "sparkline" ? (
              <SparklineBlockView block={block} ready={ready} />
            ) : null}
            {block.type === "map" ? (
              <MapBlockView
                block={block}
                filters={filters}
                onFilter={toggleFilter}
              />
            ) : null}
          </div>
        ))}
      </div>

      {detail ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/20 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-zinc-900">{t.rowDetail}</p>
              <Button size="xs" variant="ghost" onClick={() => setDetail(null)}>
                {t.closeDetail}
              </Button>
            </div>
            <dl className="space-y-2">
              {detail.columns.map((col, i) => (
                <div
                  key={col}
                  className="flex justify-between gap-4 border-b border-[var(--hairline)] py-2 text-sm"
                >
                  <dt className="text-zinc-400">{col}</dt>
                  <dd className="font-medium text-zinc-800">
                    {detail.row[i] == null ? "" : String(detail.row[i])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}
    </div>
  );
}
