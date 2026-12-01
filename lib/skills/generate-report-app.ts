import { runHardAgentPipeline } from "@/lib/agent-pipeline";
import type { AppSpec } from "@/lib/parse";
import type { SkillDefinition } from "./types";

export type GenerateReportAppInput = {
  userData: string;
  /** 首次生成可选：用户对数据用法的说明 */
  userIntent?: string;
  iterate?: { intent: string; currentSpec: AppSpec };
};

export type GenerateReportAppOutput = {
  spec: AppSpec | null;
  analysis: string;
  design: string;
  engineer: string;
};

/**
 * Skill：数据 → 可操作分析报告（AppSpec / blocks JSON）
 * 内部仍是分析师 → 设计师 → 工程师；对外是一个流程单元。
 */
export const generateReportAppSkill: SkillDefinition<
  GenerateReportAppInput,
  GenerateReportAppOutput
> = {
  id: "generate-report-app",
  name: "生成分析报告应用",
  description:
    "多 Agent 将表格/JSON 数据生成为可操作报告（stat/chart/table/filter/insight）",
  category: "report",
  inputKind: "tabular-data",
  outputKind: "app-spec",
  usesLlm: true,
  featured: true,
  async run(input, ctx) {
    return runHardAgentPipeline({
      writer: ctx.writer,
      model: ctx.model,
      userData: input.userData,
      userIntent: input.userIntent,
      iterate: input.iterate,
      abortSignal: ctx.abortSignal,
    });
  },
};
