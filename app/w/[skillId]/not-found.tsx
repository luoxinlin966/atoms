import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SkillNotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">Skill 不存在</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        请从 Skill 库选择一个可用能力。
      </p>
      <div className="mt-6">
        <Link href="/">
          <Button>返回 Skill 库</Button>
        </Link>
      </div>
    </div>
  );
}
