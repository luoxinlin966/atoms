import type { AnySkill, SkillContext, SkillDefinition, SkillMeta } from "./types";

const skills = new Map<string, AnySkill>();

export function registerSkill<TInput, TOutput>(
  skill: SkillDefinition<TInput, TOutput>,
): void {
  if (skills.has(skill.id)) {
    throw new Error(`Skill already registered: ${skill.id}`);
  }
  skills.set(skill.id, skill as AnySkill);
}

export function getSkill(id: string): AnySkill | undefined {
  return skills.get(id);
}

export function listSkills(): SkillMeta[] {
  return [...skills.values()].map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    category: s.category,
    inputKind: s.inputKind,
    outputKind: s.outputKind,
    usesLlm: s.usesLlm,
    featured: s.featured,
  }));
}

/** 按 id 执行 skill；未注册则抛错 */
export async function runSkill<TInput, TOutput>(
  id: string,
  input: TInput,
  ctx: SkillContext,
): Promise<TOutput> {
  const skill = skills.get(id);
  if (!skill) {
    throw new Error(
      `Unknown skill: ${id}. Registered: ${[...skills.keys()].join(", ") || "(none)"}`,
    );
  }
  return skill.run(input as never, ctx) as Promise<TOutput>;
}
