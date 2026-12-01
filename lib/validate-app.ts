import {
  extractJsonObject,
  parseAppSpec,
  type AppSpec,
  type Block,
} from "./parse";

export type ValidationIssue = {
  code: string;
  path: string;
  message: string;
};

export type ValidationResult =
  | { ok: true; spec: AppSpec; warnings: ValidationIssue[] }
  | { ok: false; issues: ValidationIssue[]; raw: unknown | null };

function chartIssues(block: Extract<Block, { type: "chart" }>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const option = (block.option || {}) as Record<string, unknown>;
  const series = option.series;

  if (!Array.isArray(series) || series.length === 0) {
    issues.push({
      code: "chart.empty_series",
      path: `blocks.${block.id}.option.series`,
      message: `图表「${block.title}」缺少 series 或为空`,
    });
  } else {
    series.forEach((s, i) => {
      const item = s as Record<string, unknown>;
      if (!item || typeof item !== "object") return;
      const data = item.data;
      if (Array.isArray(data) && data.length === 0) {
        issues.push({
          code: "chart.empty_data",
          path: `blocks.${block.id}.option.series.${i}.data`,
          message: `图表「${block.title}」series[${i}].data 为空`,
        });
      }
    });
  }

  if (block.chartType !== "pie") {
    if (!option.xAxis) {
      issues.push({
        code: "chart.missing_xaxis",
        path: `blocks.${block.id}.option.xAxis`,
        message: `图表「${block.title}」缺少 xAxis`,
      });
    }
    if (!option.yAxis) {
      issues.push({
        code: "chart.missing_yaxis",
        path: `blocks.${block.id}.option.yAxis`,
        message: `图表「${block.title}」缺少 yAxis`,
      });
    }
  }

  return issues;
}

/** 对已通过 zod 的 spec 做运行前质量检查（可当作 warning 或 blocking） */
export function lintAppSpec(
  spec: AppSpec,
  opts?: { treatEmptyChartAsError?: boolean },
): ValidationIssue[] {
  const blocking = opts?.treatEmptyChartAsError ?? true;
  const issues: ValidationIssue[] = [];

  for (const block of spec.blocks) {
    if (block.type === "chart") {
      const cIssues = chartIssues(block);
      if (blocking) issues.push(...cIssues);
      else issues.push(...cIssues);
    }
    if (block.type === "table") {
      if (block.rows.length === 0) {
        issues.push({
          code: "table.empty_rows",
          path: `blocks.${block.id}.rows`,
          message: `表格「${block.title}」没有行数据`,
        });
      }
    }
    if (block.type === "insight" && !block.text.trim()) {
      issues.push({
        code: "insight.empty",
        path: `blocks.${block.id}.text`,
        message: `洞察「${block.title}」文本为空`,
      });
    }
  }

  return issues;
}

/** 从模型文本或任意 JSON 做完整校验 */
export function validateAppPayload(input: unknown): ValidationResult {
  const parsed = parseAppSpec(input);
  if (!parsed.success) {
    return {
      ok: false,
      raw: input,
      issues: [
        {
          code: "zod",
          path: "root",
          message: parsed.error,
        },
      ],
    };
  }

  const warnings = lintAppSpec(parsed.data, { treatEmptyChartAsError: false });
  const blockers = lintAppSpec(parsed.data, { treatEmptyChartAsError: true }).filter(
    (i) =>
      i.code === "chart.empty_series" ||
      i.code === "insight.empty" ||
      i.code.startsWith("zod"),
  );

  // 空 series 视为可修复错误；其余 chart 缺字段已由 sanitize 兜底，降级为 warning
  const hard = blockers.filter((i) => i.code !== "chart.missing_xaxis" && i.code !== "chart.missing_yaxis");

  if (hard.length > 0) {
    return { ok: false, raw: parsed.data, issues: hard };
  }

  return { ok: true, spec: parsed.data, warnings };
}

export function validateFromModelText(text: string): ValidationResult {
  const raw = extractJsonObject(text);
  if (!raw) {
    return {
      ok: false,
      raw: null,
      issues: [
        {
          code: "extract",
          path: "root",
          message: "无法从模型输出中提取 JSON 对象",
        },
      ],
    };
  }
  return validateAppPayload(raw);
}

export function formatIssues(issues: ValidationIssue[]): string {
  return issues.map((i) => `- [${i.code}] ${i.path}: ${i.message}`).join("\n");
}
