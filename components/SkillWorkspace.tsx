"use client";

import { AtomsStudio } from "@/components/AtomsStudio";
import type { SkillMeta } from "@/lib/skills/types";

type Props = {
  skill: SkillMeta;
};

/** 报告类 skill 挂载 AtomsStudio；其它 outputKind 后续再加适配器 */
export function SkillWorkspace({ skill }: Props) {
  return (
    <AtomsStudio
      skillId={skill.id}
      skillName={skill.name}
      skillDescription={skill.description}
    />
  );
}
