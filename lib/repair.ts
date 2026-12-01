import { generateText } from "ai";
import { SYSTEM_PROMPT, BLOCKS_JSON_CONTRACT } from "./prompt";
import type { LlmModel } from "./llm";
import type { AppSpec } from "./parse";
import {
  formatIssues,
  validateAppPayload,
  validateFromModelText,
  type ValidationIssue,
} from "./validate-app";

export type RepairOutcome = {
  spec: AppSpec | null;
  attempts: number;
  issues: ValidationIssue[];
  repairedText?: string;
};

/**
 * 报错自动修复闭环：
 * 把校验/运行错误喂回模型，最多 maxAttempts 次，直到 JSON 通过或放弃。
 */
export async function repairAppLoop(options: {
  model: LlmModel;
  brokenText?: string;
  brokenSpec?: unknown;
  issues: ValidationIssue[];
  runtimeError?: string;
  userDataHint?: string;
  maxAttempts?: number;
  abortSignal?: AbortSignal;
}): Promise<RepairOutcome> {
  const maxAttempts = options.maxAttempts ?? 2;
  let lastIssues = options.issues;
  let lastText = options.brokenText ?? "";
  let lastRaw: unknown =
    options.brokenSpec ??
    (options.brokenText ? undefined : null);

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const repair = await generateText({
      model: options.model,
      system: SYSTEM_PROMPT,
      abortSignal: options.abortSignal,
      prompt: [
        "你是修复器。上一次生成的应用 JSON 未通过校验或运行失败。",
        "请【仅】输出一份修正后的完整 blocks JSON（可用 ```json 包裹），不要输出思考过程。",
        "",
        BLOCKS_JSON_CONTRACT,
        "",
        options.userDataHint
          ? `【用户数据提示】\n${options.userDataHint.slice(0, 1500)}\n`
          : "",
        "【校验 / 运行错误】",
        formatIssues(lastIssues),
        options.runtimeError
          ? `\n【运行时错误】\n${options.runtimeError.slice(0, 1000)}`
          : "",
        "",
        "【待修复内容】",
        lastText
          ? lastText.slice(-3000)
          : JSON.stringify(lastRaw, null, 2).slice(0, 3000),
      ]
        .filter(Boolean)
        .join("\n"),
    });

    lastText = repair.text;
    const validated = validateFromModelText(repair.text);
    if (validated.ok) {
      return {
        spec: validated.spec,
        attempts: attempt,
        issues: validated.warnings,
        repairedText: repair.text,
      };
    }

    // 若提取失败但有 raw，再试 zod
    if (validated.raw) {
      const again = validateAppPayload(validated.raw);
      if (again.ok) {
        return {
          spec: again.spec,
          attempts: attempt,
          issues: again.warnings,
          repairedText: repair.text,
        };
      }
      lastIssues = again.issues;
      lastRaw = again.raw;
    } else {
      lastIssues = validated.issues;
    }
  }

  return { spec: null, attempts: maxAttempts, issues: lastIssues, repairedText: lastText };
}
