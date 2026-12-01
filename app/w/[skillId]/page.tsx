import { notFound } from "next/navigation";
import { SkillWorkspace } from "@/components/SkillWorkspace";
import { ensureSkillsRegistered, getSkill } from "@/lib/skills";

type PageProps = {
  params: Promise<{ skillId: string }>;
};

export default async function SkillWorkspacePage({ params }: PageProps) {
  const { skillId } = await params;
  ensureSkillsRegistered();
  const skill = getSkill(skillId);
  if (!skill) notFound();

  const meta = {
    id: skill.id,
    name: skill.name,
    description: skill.description,
    category: skill.category,
    inputKind: skill.inputKind,
    outputKind: skill.outputKind,
    usesLlm: skill.usesLlm,
    featured: skill.featured,
  };

  return <SkillWorkspace skill={meta} />;
}
