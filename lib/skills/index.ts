import { registerSkill } from "./registry";
import { generateReportAppSkill } from "./generate-report-app";
import { compareDashboardSkill } from "./compare-dashboard";

let bootstrapped = false;

/** 注册全部内置 skill（幂等） */
export function ensureSkillsRegistered() {
  if (bootstrapped) return;
  registerSkill(generateReportAppSkill);
  registerSkill(compareDashboardSkill);
  bootstrapped = true;
}

export { registerSkill, getSkill, listSkills, runSkill } from "./registry";
export type {
  SkillContext,
  SkillDefinition,
  AnySkill,
  SkillMeta,
  SkillCategory,
  SkillInputKind,
  SkillOutputKind,
} from "./types";
export type {
  GenerateReportAppInput,
  GenerateReportAppOutput,
} from "./generate-report-app";
export type {
  CompareDashboardInput,
  CompareDashboardOutput,
} from "./compare-dashboard";
