export type AgentStep = {
  role: string;
  goal: string;
  /** 流式输出中用于分隔/点亮的标记 */
  marker: string;
};

/**
 * 多阶段 Agent 软编排定义（可扩展数组）。
 * 不引入 LangGraph；后续加步骤只需往数组追加。
 */
export const AGENT_STEPS: AgentStep[] = [
  {
    role: "数据分析师",
    goal: "读数据，输出字段类型、统计摘要、关键洞察",
    marker: "【数据分析师】",
  },
  {
    role: "图表设计师",
    goal: "规划可操作报告：filter + searchable table + chart + insight（不要 form），说明联动维度与 colSpan",
    marker: "【图表设计师】",
  },
  {
    role: "前端工程师",
    goal: "为每个 chart 生成合法 echarts option，输出 blocks JSON",
    marker: "【前端工程师】",
  },
];

/** 拼装角色链说明，供 SYSTEM_PROMPT 使用 */
export function formatAgentStepsPrompt(): string {
  return AGENT_STEPS.map(
    (s, i) =>
      `${i + 1}. ${s.marker}\n   角色：${s.role}\n   目标：${s.goal}`,
  ).join("\n");
}
