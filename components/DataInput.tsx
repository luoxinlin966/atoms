"use client";

import { useEffect, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXAMPLE_DATASETS } from "@/lib/examples";
import {
  COMPARE_EXAMPLE,
  packCompareData,
  unpackCompareData,
} from "@/lib/compare-data";
import { DataProfilePanel } from "@/components/DataProfilePanel";
import { SHOWCASE_DATA, SHOWCASE_SPEC } from "@/lib/showcase";
import type { AppSpec } from "@/lib/parse";
import { useI18n } from "@/components/I18nProvider";

export type GenerateOptions = {
  intent?: string;
};

type DataInputProps = {
  value: string;
  onChange: (value: string) => void;
  onGenerate: (opts?: GenerateOptions) => void;
  onGenerateWithData?: (data: string, opts?: GenerateOptions) => void;
  onLoadShowcase?: (data: string, spec: AppSpec) => void;
  disabled?: boolean;
  showExamples?: boolean;
  /** 主按钮文案，默认「生成应用」 */
  generateLabel?: string;
  /** 是否展示炫技示例（仅报告类 skill） */
  showShowcase?: boolean;
  /** single=单数据；compare=基准+对比 */
  mode?: "single" | "compare";
};

export function DataInput({
  value,
  onChange,
  onGenerate,
  onGenerateWithData,
  onLoadShowcase,
  disabled,
  showExamples = true,
  generateLabel,
  showShowcase = true,
  mode = "single",
}: DataInputProps) {
  const { t } = useI18n();
  const isCompare = mode === "compare";
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [baseline, setBaseline] = useState("");
  const [compare, setCompare] = useState("");
  const [intent, setIntent] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<"baseline" | "compare">("baseline");

  const generateOpts = (): GenerateOptions => ({
    intent: intent.trim() || undefined,
  });

  useEffect(() => {
    if (!isCompare) return;
    const unpacked = unpackCompareData(value);
    if (unpacked) {
      setBaseline(unpacked.baseline);
      setCompare(unpacked.compare);
    } else if (!value.trim()) {
      setBaseline("");
      setCompare("");
    }
  }, [value, isCompare]);

  const exampleMeta: Record<string, { title: string; description: string }> = {
    sales: { title: t.exampleSales, description: t.exampleSalesDesc },
    users: { title: t.exampleUsers, description: t.exampleUsersDesc },
    ops: { title: t.exampleOps, description: t.exampleOpsDesc },
  };

  const emitCompare = (nextBase: string, nextCompare: string) => {
    setBaseline(nextBase);
    setCompare(nextCompare);
    if (!nextBase.trim() && !nextCompare.trim()) onChange("");
    else onChange(packCompareData(nextBase, nextCompare));
  };

  const loadFile = async (file: File) => {
    const name = file.name.toLowerCase();
    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      alert(t.excelHint);
      return;
    }
    const text = await file.text();
    if (isCompare) {
      if (targetRef.current === "compare") emitCompare(baseline, text);
      else emitCompare(text, compare);
    } else {
      onChange(text);
    }
  };

  const fetchUrl = async () => {
    if (!url.trim()) return;
    setFetching(true);
    try {
      const res = await fetch("/api/fetch-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || t.fetchFailed);
      if (isCompare) {
        if (targetRef.current === "compare") emitCompare(baseline, json.data);
        else emitCompare(json.data, compare);
      } else {
        onChange(json.data);
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : t.fetchFailed);
    } finally {
      setFetching(false);
    }
  };

  const canGenerate = isCompare
    ? Boolean(baseline.trim() && compare.trim())
    : Boolean(value.trim());
  const canClear = isCompare
    ? Boolean(baseline.trim() || compare.trim() || intent.trim())
    : Boolean(value.trim() || intent.trim());

  const clearAll = () => {
    if (isCompare) emitCompare("", "");
    else onChange("");
    setIntent("");
    setFileName(null);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto">
        <div>
          <p className="font-display text-lg font-semibold tracking-tight text-zinc-900">
            {t.start}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            {isCompare ? t.compareStartHint : t.startHint}
          </p>
        </div>

        {showExamples ? (
          <div className="space-y-2">
            {isCompare ? (
              <div className="rounded-2xl border border-[var(--hairline)] bg-white/80 px-3 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-800">
                      {t.exampleCompare}
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {t.exampleCompareDesc}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => {
                      const packed = packCompareData(
                        COMPARE_EXAMPLE.baseline,
                        COMPARE_EXAMPLE.compare,
                      );
                      emitCompare(
                        COMPARE_EXAMPLE.baseline,
                        COMPARE_EXAMPLE.compare,
                      );
                      if (onGenerateWithData)
                        onGenerateWithData(packed, generateOpts());
                      else onGenerate(generateOpts());
                    }}
                  >
                    {t.generate}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {showShowcase && onLoadShowcase ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange(SHOWCASE_DATA);
                      onLoadShowcase(SHOWCASE_DATA, SHOWCASE_SPEC);
                    }}
                    className="w-full rounded-2xl bg-zinc-900 px-4 py-3 text-left text-white transition hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <div className="text-sm font-medium">{t.openShowcase}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {t.openShowcaseHint}
                    </div>
                  </button>
                ) : null}
                {EXAMPLE_DATASETS.map((ex) => {
                  const meta = exampleMeta[ex.id] || {
                    title: ex.title,
                    description: ex.description,
                  };
                  return (
                    <div
                      key={ex.id}
                      className="rounded-2xl border border-[var(--hairline)] bg-white/80 px-3 py-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-zinc-800">
                            {meta.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            {meta.description}
                          </p>
                        </div>
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={disabled}
                          onClick={() => {
                            onChange(ex.data);
                            if (onGenerateWithData)
                              onGenerateWithData(ex.data, generateOpts());
                            else onGenerate(generateOpts());
                          }}
                        >
                          {t.generate}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        ) : null}

        <div className="space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,.txt,.xlsx,.xls"
            disabled={disabled}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFileName(f.name);
                void loadFile(f);
              }
            }}
          />
          <div className="flex h-9 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={disabled}
              className="shrink-0"
              onClick={() => {
                targetRef.current = "baseline";
                fileRef.current?.click();
              }}
            >
              {isCompare ? t.chooseBaselineFile : t.chooseFile}
            </Button>
            {isCompare ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={disabled}
                className="shrink-0"
                onClick={() => {
                  targetRef.current = "compare";
                  fileRef.current?.click();
                }}
              >
                {t.chooseCompareFile}
              </Button>
            ) : null}
            <span className="min-w-0 truncate text-xs text-zinc-500">
              {fileName || t.noFileChosen}
            </span>
          </div>
          <div className="flex gap-2">
            <Input
              value={url}
              disabled={disabled || fetching}
              placeholder={t.urlPlaceholder}
              className="h-9 rounded-xl"
              onChange={(e) => setUrl(e.target.value)}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={disabled || fetching || !url.trim()}
              onClick={() => {
                targetRef.current = isCompare ? "baseline" : "baseline";
                void fetchUrl();
              }}
            >
              {fetching ? "…" : isCompare ? t.fetchBaseline : t.fetch}
            </Button>
            {isCompare ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={disabled || fetching || !url.trim()}
                onClick={() => {
                  targetRef.current = "compare";
                  void fetchUrl();
                }}
              >
                {t.fetchCompare}
              </Button>
            ) : null}
          </div>
        </div>

        {isCompare ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-600">{t.baselineLabel}</p>
              <Textarea
                value={baseline}
                disabled={disabled}
                onChange={(e) => emitCompare(e.target.value, compare)}
                placeholder={t.baselinePlaceholder}
                className="min-h-[100px] rounded-2xl border-zinc-200 font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-600">{t.compareLabel}</p>
              <Textarea
                value={compare}
                disabled={disabled}
                onChange={(e) => emitCompare(baseline, e.target.value)}
                placeholder={t.comparePlaceholder}
                className="min-h-[100px] rounded-2xl border-zinc-200 font-mono text-xs"
              />
            </div>
            <DataProfilePanel data={baseline} />
          </div>
        ) : (
          <>
            <DataProfilePanel data={value} />
            <Textarea
              value={value}
              disabled={disabled}
              onChange={(e) => onChange(e.target.value)}
              placeholder={t.dataPlaceholder}
              className="min-h-[140px] rounded-2xl border-zinc-200 font-mono text-xs"
            />
          </>
        )}

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-medium text-zinc-600">{t.intentLabel}</p>
            <p className="text-[11px] text-zinc-400">{t.intentHint}</p>
          </div>
          <Textarea
            value={intent}
            disabled={disabled}
            onChange={(e) => setIntent(e.target.value)}
            placeholder={t.intentPlaceholder}
            className="min-h-[72px] rounded-2xl border-zinc-200 text-xs"
          />
        </div>
      </div>

      <div className="shrink-0 -mx-3 flex justify-end gap-2 border-t border-[var(--hairline)] bg-white/90 px-3 pt-3 backdrop-blur md:-mx-4 md:px-4">
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled || !canClear}
          onClick={clearAll}
        >
          {t.clear}
        </Button>
        <Button
          size="sm"
          disabled={disabled || !canGenerate}
          onClick={() => onGenerate(generateOpts())}
        >
          {generateLabel || (isCompare ? t.generateCompare : t.generateApp)}
        </Button>
      </div>
    </div>
  );
}
