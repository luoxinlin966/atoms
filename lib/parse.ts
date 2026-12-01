import { z } from "zod";

export const chartTypeSchema = z.enum([
  "bar",
  "line",
  "pie",
  "scatter",
  "area",
]);

export const colSpanSchema = z.union([
  z.literal(3),
  z.literal(4),
  z.literal(6),
  z.literal(8),
  z.literal(12),
]);

const layoutFields = {
  colSpan: colSpanSchema.optional(),
};

const statBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("stat"),
  title: z.string(),
  value: z.union([z.string(), z.number()]).transform(String),
  trend: z.string().optional(),
  /** 点击指标卡时写入全局筛选 */
  filterValue: z.string().optional(),
  ...layoutFields,
});

const chartBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("chart"),
  chartType: chartTypeSchema,
  title: z.string(),
  option: z.record(z.unknown()),
  ...layoutFields,
});

const tableBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("table"),
  title: z.string(),
  columns: z.array(z.string()).min(1),
  rows: z.array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()]))),
  searchable: z.boolean().optional().default(true),
  pageSize: z.number().int().min(3).max(50).optional().default(8),
  ...layoutFields,
});

const insightBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("insight"),
  title: z.string(),
  text: z.string(),
  ...layoutFields,
});

const formFieldSchema = z.object({
  name: z.string(),
  label: z.string(),
  inputType: z.enum(["text", "number", "select"]).default("text"),
  options: z.array(z.string()).optional(),
  placeholder: z.string().optional(),
});

const formBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("form"),
  title: z.string(),
  fields: z.array(formFieldSchema).min(1),
  submitLabel: z.string().optional().default("提交"),
  /** 提交后按 columns 顺序追加到该 table */
  targetTableId: z.string().optional(),
  ...layoutFields,
});

const filterBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("filter"),
  title: z.string(),
  field: z.string(),
  options: z.array(z.string()).min(1),
  ...layoutFields,
});

const sparklineBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("sparkline"),
  title: z.string(),
  value: z.union([z.string(), z.number()]).transform(String),
  trend: z.string().optional(),
  data: z.array(z.number()).min(2),
  ...layoutFields,
});

const mapPointSchema = z.object({
  name: z.string(),
  value: z.union([z.string(), z.number()]).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

const mapBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("map"),
  title: z.string(),
  points: z.array(mapPointSchema).min(1),
  ...layoutFields,
});

export const blockSchema = z.discriminatedUnion("type", [
  statBlockSchema,
  chartBlockSchema,
  tableBlockSchema,
  insightBlockSchema,
  formBlockSchema,
  filterBlockSchema,
  sparklineBlockSchema,
  mapBlockSchema,
]);

export const appSpecSchema = z.object({
  title: z.string().min(1),
  summary: z.string().optional().default(""),
  blocks: z.array(blockSchema).min(1),
});

export type AppSpec = z.infer<typeof appSpecSchema>;
export type Block = z.infer<typeof blockSchema>;
export type ChartBlock = z.infer<typeof chartBlockSchema>;

/** 补齐 chart option 缺失的基础字段，避免沙箱空白 */
export function sanitizeChartOption(
  option: Record<string, unknown>,
  chartType: z.infer<typeof chartTypeSchema>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...option };

  if (!Array.isArray(next.series) || next.series.length === 0) {
    const seriesType = chartType === "area" ? "line" : chartType;
    next.series = [
      {
        type: seriesType,
        data: [],
        ...(chartType === "area" ? { areaStyle: {} } : {}),
      },
    ];
  } else {
    next.series = (next.series as Record<string, unknown>[]).map((s) => {
      const seriesType =
        typeof s.type === "string"
          ? s.type
          : chartType === "area"
            ? "line"
            : chartType;
      return {
        ...s,
        type: seriesType,
        ...(chartType === "area" && !s.areaStyle ? { areaStyle: {} } : {}),
      };
    });
  }

  if (chartType !== "pie") {
    if (!next.xAxis) next.xAxis = { type: "category", data: [] };
    if (!next.yAxis) next.yAxis = { type: "value" };
  } else if (!next.tooltip) {
    next.tooltip = { trigger: "item" };
  }

  if (!next.tooltip) next.tooltip = { trigger: chartType === "pie" ? "item" : "axis" };

  return next;
}

export function defaultColSpan(block: Block): 3 | 4 | 6 | 8 | 12 {
  if (block.colSpan) return block.colSpan;
  if (block.type === "stat" || block.type === "sparkline") return 3;
  if (block.type === "filter") return 4;
  if (
    block.type === "chart" ||
    block.type === "table" ||
    block.type === "form" ||
    block.type === "map"
  ) {
    return 6;
  }
  return 12;
}

export function sanitizeAppSpec(spec: AppSpec): AppSpec {
  return {
    ...spec,
    blocks: spec.blocks.map((b) => {
      if (b.type !== "chart") return b;
      return {
        ...b,
        option: sanitizeChartOption(
          b.option as Record<string, unknown>,
          b.chartType,
        ),
      };
    }),
  };
}

/** 从模型文本中提取 JSON（优先 ```json 代码块，否则找最外层大括号） */
export function extractJsonObject(text: string): unknown | null {
  const fenced = text.match(/```json\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      /* fall through */
    }
  }

  const start = text.lastIndexOf("{");
  if (start === -1) return null;

  for (let i = start; i >= 0; i--) {
    if (text[i] !== "{") continue;
    let depth = 0;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(text.slice(i, j + 1));
          } catch {
            break;
          }
        }
      }
    }
  }
  return null;
}

export function parseAppSpec(input: unknown): {
  success: true;
  data: AppSpec;
} | {
  success: false;
  error: string;
} {
  const parsed = appSpecSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    };
  }
  return { success: true, data: sanitizeAppSpec(parsed.data) };
}

export function extractAppSpec(text: string): AppSpec | null {
  const raw = extractJsonObject(text);
  if (!raw) return null;
  const result = parseAppSpec(raw);
  return result.success ? result.data : null;
}

export function normalizeUserData(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    /* not json */
  }

  return trimmed;
}

export function tryParseCsvPreview(raw: string): {
  headers: string[];
  rows: string[][];
} | null {
  const lines = raw
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2 || !lines[0].includes(",")) return null;

  const split = (line: string) =>
    line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));

  const headers = split(lines[0]);
  const rows = lines.slice(1).map(split);
  if (headers.length < 2) return null;
  return { headers, rows };
}
