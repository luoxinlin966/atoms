"use client";

import Link from "next/link";
import type { SkillMeta } from "@/lib/skills/types";
import { useI18n } from "@/components/I18nProvider";
import { LangSwitch } from "@/components/LangSwitch";
import { Button } from "@/components/ui/button";

const categoryLabel: Record<string, { zh: string; en: string }> = {
  report: { zh: "报告", en: "Report" },
  data: { zh: "数据", en: "Data" },
  utility: { zh: "工具", en: "Utility" },
};

function SkillCard({
  skill,
  locale,
  useLabel,
  featuredLabel,
  llmLabel,
  deterministicLabel,
}: {
  skill: SkillMeta;
  locale: "zh" | "en";
  useLabel: string;
  featuredLabel: string;
  llmLabel: string;
  deterministicLabel: string;
}) {
  const cat = categoryLabel[skill.category]?.[locale] ?? skill.category;
  return (
    <div className="flex flex-col rounded-2xl border border-[var(--hairline)] bg-white/80 p-5 transition hover:border-zinc-300 hover:shadow-[0_8px_30px_rgba(9,9,11,0.04)]">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
          {cat}
        </span>
        {skill.featured ? (
          <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white">
            {featuredLabel}
          </span>
        ) : null}
        <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-[10px] text-zinc-400">
          {skill.usesLlm ? llmLabel : deterministicLabel}
        </span>
      </div>
      <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-900">
        {skill.name}
      </h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-500">
        {skill.description}
      </p>
      <div className="mt-5">
        <Link href={`/w/${skill.id}`}>
          <Button size="sm">{useLabel}</Button>
        </Link>
      </div>
    </div>
  );
}

export function SkillLibrary({ skills }: { skills: SkillMeta[] }) {
  const { t, locale } = useI18n();
  const sorted = [...skills].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return a.name.localeCompare(b.name, locale === "zh" ? "zh" : "en");
  });

  return (
    <div className="min-h-dvh bg-[var(--background)]">
      <header className="flex h-14 items-center justify-between border-b border-[var(--hairline)] bg-white/70 px-4 backdrop-blur-md md:px-8">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-xl font-bold tracking-tight md:text-2xl">
            Atoms
          </h1>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            {t.skillLibrarySub}
          </span>
        </div>
        <LangSwitch />
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">
        <div className="mb-8 max-w-2xl">
          <p className="font-display text-3xl font-semibold tracking-tight text-zinc-900 md:text-4xl">
            {t.skillLibraryTitle}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-zinc-500 md:text-base">
            {t.skillLibraryDesc}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {sorted.map((skill) => (
            <SkillCard
              key={skill.id}
              skill={skill}
              locale={locale}
              useLabel={t.useSkill}
              featuredLabel={t.featured}
              llmLabel={t.skillUsesLlm}
              deterministicLabel={t.skillDeterministic}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
