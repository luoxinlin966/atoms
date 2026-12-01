import { runHardAgentPipeline } from "@/lib/agent-pipeline";
import type { AppSpec } from "@/lib/parse";
import type { SkillDefinition } from "./types";

export type CompareDashboardInput = {
  userData: string;
  /** 首次生成可选：用户对对比口径 / 关注指标的说明 */
  userIntent?: string;
  iterate?: { intent: string; currentSpec: AppSpec };
};

export type CompareDashboardOutput = {
  spec: AppSpec | null;
  analysis: string;
  design: string;
  engineer: string;
};

/**
 * Skill：两份数据 → 对比看板（delta 指标 / 双系列图 / 变化洞察）
 */
export const compareDashboardSkill: SkillDefinition<
  CompareDashboardInput,
  CompareDashboardOutput
> = {
  id: "compare-dashboard",
  name: "对比看板",
  description:
    "粘贴基准与对比两份数据，生成差异指标、双系列对比图与变化洞察看板",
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
      variant: "compare",
    });
  },
};
