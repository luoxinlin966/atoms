import { SkillLibrary } from "@/components/SkillLibrary";
import { ensureSkillsRegistered, listSkills } from "@/lib/skills";

export default function Home() {
  ensureSkillsRegistered();
  const skills = listSkills();
  return <SkillLibrary skills={skills} />;
}
