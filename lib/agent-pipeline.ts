import { streamText, type UIMessageStreamWriter } from "ai";
import { AGENT_STEPS } from "./agent-steps";
import type { LlmModel } from "./llm";
import { BLOCKS_JSON_CONTRACT, COMPARE_BOARD_CONTRACT } from "./prompt";
import { repairAppLoop } from "./repair";
import type { AppSpec } from "./parse";
import { validateFromModelText } from "./validate-app";
import { compactUserDataForLlm } from "./compact-data";

export type PipelineVariant = "report" | "compare";

type StepStatus = "pending" | "running" | "done" | "error";

function emitStep(
  writer: UIMessageStreamWriter,
  index: number,
  status: StepStatus,
  extra?: Record<string, unknown>,
) {
  const step = AGENT_STEPS[index];
  writer.write({
    type: "data-step",
    id: `step-${index}`,
    data: {
      index,
      role: step.role,
      marker: step.marker,
      status,
      ...extra,
    },
  });
}

async function streamRoleText(options: {
  writer: UIMessageStreamWriter;
  model: LlmModel;
  system: string;
  prompt: string;
  textId: string;
  prefix: string;
  abortSignal?: AbortSignal;
}): Promise<string> {
  const { writer, model, system, prompt, textId, prefix, abortSignal } = options;

  writer.write({ type: "text-start", id: textId });
  writer.write({ type: "text-delta", id: textId, delta: prefix });

  const result = streamText({
    model,
    system,
    prompt,
    abortSignal,
  });

  for await (const chunk of result.textStream) {
    writer.write({ type: "text-delta", id: textId, delta: chunk });
  }

  writer.write({ type: "text-end", id: textId });
  return prefix + (await result.text);
}

async function finalizeEngineerOutput(options: {
  writer: UIMessageStreamWriter;
  model: LlmModel;
  engineer: string;
  userData: string;
  abortSignal?: AbortSignal;
}): Promise<AppSpec | null> {
  const { writer, model, engineer, userData, abortSignal } = options;
  let validated = validateFromModelText(engineer);
  let spec = validated.ok ? validated.spec : null;

  if (!spec) {
    writer.write({
      type: "data-repair",
      id: "repair-start",
      data: {
        status: "start",
        message: "工程师输出未通过校验，启动自动修复…",
        issues: validated.ok ? [] : validated.issues,
      },
    });

    const repaired = await repairAppLoop({
      model,
      brokenText: engineer,
      issues: validated.ok ? [] : validated.issues,
      userDataHint: userData,
      maxAttempts: 2,
      abortSignal,
    });

    if (repaired.spec) {
      spec = repaired.spec;
      const id = "repair-json";
      writer.write({ type: "text-start", id });
      writer.write({
        type: "text-delta",
        id,
        delta: `\n\n\`\`\`json\n${JSON.stringify(spec, null, 2)}\n\`\`\`\n`,
      });
      writer.write({ type: "text-end", id });
      writer.write({
        type: "data-repair",
        id: "repair-done",
        data: {
          status: "ok",
          attempts: repaired.attempts,
          message: `已自动修复（第 ${repaired.attempts} 次）`,
        },
      });
    } else {
      writer.write({
        type: "data-repair",
        id: "repair-fail",
        data: {
          status: "fail",
          attempts: repaired.attempts,
          issues: repaired.issues,
          message: "自动修复仍未通过校验",
        },
      });
      emitStep(writer, 2, "error");
      return null;
    }
  }

  emitStep(writer, 2, "done");
  return spec;
}

/**
 * 迭代模式：不重跑分析师/设计师，只基于当前 App JSON + 用户意图改一版。
 * （打开历史会话后再改，走这条，避免「重新生成一遍」）
 */
async function runIterateAgent(options: {
  writer: UIMessageStreamWriter;
  model: LlmModel;
  userData: string;
  iterate: { intent: string; currentSpec: AppSpec };
  abortSignal?: AbortSignal;
}): Promise<{ spec: AppSpec | null; analysis: string; design: string; engineer: string }> {
  const { writer, model, userData, iterate, abortSignal } = options;

  // 前两步标记为跳过（已有上下文）
  emitStep(writer, 0, "done", { skipped: true, reason: "iterate" });
  emitStep(writer, 1, "done", { skipped: true, reason: "iterate" });
  emitStep(writer, 2, "pending");

  const analysis = "（迭代模式：复用已有应用，跳过数据分析师）";
  const design = "（迭代模式：按用户意图局部修改 blocks，跳过图表设计师）";

  writer.write({
    type: "text-start",
    id: "iterate-note",
  });
  writer.write({
    type: "text-delta",
    id: "iterate-note",
    delta: "\n\n【迭代模式】基于当前应用 JSON 局部修改，不重新跑分析/设计。\n",
  });
  writer.write({ type: "text-end", id: "iterate-note" });

  emitStep(writer, 2, "running");
  const engineer = await streamRoleText({
    writer,
    model,
    textId: "agent-engineer",
    prefix: `\n\n${AGENT_STEPS[2].marker}\n`,
    abortSignal,
    system: [
      "你是前端工程师，正在做「增量修改」。",
      "必须保留未提及的 block（同 id、字段尽量原样）。",
      "只按用户意图新增/修改/删除相关 block，输出完整新 JSON。",
      "可先一两句说明改了什么，再输出 ```json。不要输出 HTML/JS。",
      BLOCKS_JSON_CONTRACT,
    ].join("\n"),
    prompt: [
      userData
        ? `【用户数据】\n${compactUserDataForLlm(userData, 16000)}`
        : "",
      `【用户意图】\n${iterate.intent}`,
      `【当前应用 JSON — 请在此基础上修改】\n\`\`\`json\n${JSON.stringify(iterate.currentSpec, null, 2).slice(0, 12000)}\n\`\`\``,
      "请输出修改后的完整应用 JSON。统计类数字须与用户数据全量一致。",
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  const spec = await finalizeEngineerOutput({
    writer,
    model,
    engineer,
    userData,
    abortSignal,
  });

  return { spec, analysis, design, engineer };
}

/**
 * 硬编排多 Agent：
 * - 首次生成：分析师 → 设计师 → 工程师（三步）
 * - 迭代修改：只跑工程师一步，带着当前 App JSON
 */
export async function runHardAgentPipeline(options: {
  writer: UIMessageStreamWriter;
  model: LlmModel;
  userData: string;
  /** 首次生成时的可选使用意图（口径 / 关注指标 / 图表偏好） */
  userIntent?: string;
  /** 迭代模式：带上现有 spec + 用户意图，不重跑前两步 */
  iterate?: { intent: string; currentSpec: AppSpec };
  abortSignal?: AbortSignal;
  /** report=分析报告；compare=双数据对比看板 */
  variant?: PipelineVariant;
}): Promise<{ spec: AppSpec | null; analysis: string; design: string; engineer: string }> {
  const {
    writer,
    model,
    userData,
    userIntent,
    iterate,
    abortSignal,
    variant = "report",
  } = options;
  const isCompare = variant === "compare";
  const goal = userIntent?.trim() || "";
  const goalBlock = goal
    ? `\n\n【用户意图】（优先服从）\n${goal}`
    : "";

  if (iterate) {
    return runIterateAgent({ writer, model, userData, iterate, abortSignal });
  }

  const dataForLlm = compactUserDataForLlm(userData, 24000);

  // 预置三步 pending
  AGENT_STEPS.forEach((_, i) => emitStep(writer, i, "pending"));

  // —— 1. 数据分析师 ——
  emitStep(writer, 0, "running");
  const analysis = await streamRoleText({
    writer,
    model,
    textId: "agent-analyst",
    prefix: `\n\n${AGENT_STEPS[0].marker}\n`,
    abortSignal,
    system: isCompare
      ? "你是对比分析师。数据含 ===BASELINE===（基准/A）与 ===COMPARE===（对比/B）。对齐业务维度（日期/年份、国家/城市、指标值），算差值与相对变化；指出上升/下降驱动。严禁把 page/pages/per_page/total/sourceid/lastupdated 等分页信封当对比主体。不要输出 blocks JSON，不要写前端代码。用中文，简洁有据。"
      : "你是数据分析师。只做数据理解，不要输出 blocks JSON，不要写前端代码。用中文，简洁有据。必须基于全部行做统计，禁止只分析前几条或单一品类。",
    prompt: isCompare
      ? [
          "请对比两份数据，输出：1) 业务字段对齐（忽略分页元数据）2) 关键业务指标的基准值/对比值/差值/变化率 3) 3~5 条变化洞察（谁升谁降、为什么）。若像 GDP/气温序列，按年份或日期对齐。",
          `【用户数据】\n${dataForLlm}${goalBlock}`,
        ].join("\n\n")
      : [
          "请阅读用户数据，输出：1) 字段与类型 2) 全量行数与关键统计摘要（分品类/维度） 3) 3~5 条业务洞察。",
          `【用户数据】\n${dataForLlm}${goalBlock}`,
        ].join("\n\n"),
  });
  emitStep(writer, 0, "done");

  // —— 2. 图表设计师 ——
  emitStep(writer, 1, "running");
  const design = await streamRoleText({
    writer,
    model,
    textId: "agent-designer",
    prefix: `\n\n${AGENT_STEPS[1].marker}\n`,
    abortSignal,
    system: isCompare
      ? "你是对比看板设计师。规划业务实体对比（国家/城市/品类），不是接口快照 diff：delta/trend 的 stat、双系列 A/B chart、含差值列的 table、变化 insight；可含 filter；不要 form。标题写清对比对象。说明 series 命名与 colSpan。不要输出最终 JSON。"
      : "你是图表/应用设计师。规划「可操作报告」而非静态幻灯片：必须含 filter、可搜索 table、chart、insight；关键 stat 尽量带 filterValue；不要规划 form（数据增删改在数据源页）。说明联动维度词与 colSpan。覆盖全量数据维度，不要只做单一品类样例。不要输出最终 JSON。",
    prompt: [
      `【分析师结论】\n${analysis.slice(0, 3500)}${goalBlock}`,
      isCompare
        ? "请给出：对比看板标题（体现对比对象，禁止「数据快照差异」）、block 列表（类型+标题+图表类型，标出哪些是双系列）、布局思路。"
        : "请给出：应用标题建议、block 列表（类型+标题+图表类型）、布局思路。",
    ].join("\n\n"),
  });
  emitStep(writer, 1, "done");

  // —— 3. 前端工程师 ——
  emitStep(writer, 2, "running");
  const engineer = await streamRoleText({
    writer,
    model,
    textId: "agent-engineer",
    prefix: `\n\n${AGENT_STEPS[2].marker}\n`,
    abortSignal,
    system: [
      "你是前端工程师。根据设计师方案输出【唯一】一份符合契约的 blocks JSON。",
      "可先用一两句说明，然后输出 ```json 代码块。不要输出完整 HTML/JS。",
      isCompare
        ? "数值必须同时来自 BASELINE 与 COMPARE，禁止只写一侧或编造。"
        : "stat/table/chart 的数值必须来自用户数据全量（如商品总数=全部行数），禁止只写前 4 条样例。",
      goal ? "若有【用户意图】，布局与指标选择必须优先落实该意图。" : "",
      BLOCKS_JSON_CONTRACT,
      isCompare ? COMPARE_BOARD_CONTRACT : "",
    ]
      .filter(Boolean)
      .join("\n"),
    prompt: [
      `【用户数据】\n${dataForLlm}${goalBlock}`,
      `【分析师】\n${analysis.slice(0, 2500)}`,
      `【设计师】\n${design.slice(0, 2500)}`,
      isCompare
        ? "请输出完整可运行的对比看板 JSON。"
        : "请输出完整可运行的应用 JSON。",
    ].join("\n\n"),
  });

  const spec = await finalizeEngineerOutput({
    writer,
    model,
    engineer,
    userData,
    abortSignal,
  });

  return { spec, analysis, design, engineer };
}

/** 从用户消息里粗提取数据与迭代意图 */
export function parsePipelineIntent(userText: string): {
  mode: "generate" | "iterate";
  userData: string;
  intent?: string;
  /** 首次生成时的可选使用意图 */
  userIntent?: string;
  currentSpec?: AppSpec;
} {
  const intentMatch = userText.match(/用户意图[：:]\s*([\s\S]+)$/);
  const userGoalMatch = userText.match(/【用户意图】\n([\s\S]+?)(?:\n\n【|$)/);
  const dataMatch = userText.match(/【用户数据】\n([\s\S]+?)(?:\n\n【|$)/);
  const jsonMatch = userText.match(/```json\s*([\s\S]*?)```/);

  if (intentMatch || userText.includes("按用户意图修改")) {
    let currentSpec: AppSpec | undefined;
    if (jsonMatch?.[1]) {
      try {
        currentSpec = JSON.parse(jsonMatch[1]) as AppSpec;
      } catch {
        /* ignore */
      }
    }
    return {
      mode: "iterate",
      userData: dataMatch?.[1]?.trim() || "",
      intent: intentMatch?.[1]?.trim() || userText,
      currentSpec,
    };
  }

  const userIntent = userGoalMatch?.[1]?.trim() || undefined;

  if (dataMatch?.[1]) {
    return {
      mode: "generate",
      userData: dataMatch[1].trim(),
      userIntent,
    };
  }

  return { mode: "generate", userData: userText, userIntent };
}
