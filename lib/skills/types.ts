import type { UIMessageStreamWriter } from "ai";
import type { LlmModel } from "@/lib/llm";

/** 所有 skill 共享的运行时上下文（流式 writer、模型、取消） */
export type SkillContext = {
  writer: UIMessageStreamWriter;
  model: LlmModel;
  abortSignal?: AbortSignal;
};

export type SkillInputKind = "tabular-data" | "none";
export type SkillOutputKind = "app-spec" | "profile";
export type SkillCategory = "report" | "data" | "utility";

export type SkillMeta = {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  inputKind: SkillInputKind;
  outputKind: SkillOutputKind;
  /** 是否调用 LLM */
  usesLlm: boolean;
  /** 库页推荐标记 */
  featured?: boolean;
};

/**
 * 流程单元：可独立注册、可被编排调用。
 * 新增能力 = 新增 skill 文件并 register，不必改 chat 路由核心。
 */
export type SkillDefinition<TInput = unknown, TOutput = unknown> = SkillMeta & {
  run: (input: TInput, ctx: SkillContext) => Promise<TOutput>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnySkill = SkillDefinition<any, any>;
