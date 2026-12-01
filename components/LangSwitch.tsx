"use client";

import { useI18n } from "@/components/I18nProvider";

export function LangSwitch() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div className="inline-flex items-center rounded-full border border-zinc-200 bg-white p-0.5 text-[11px]">
      <button
        type="button"
        onClick={() => setLocale("zh")}
        className={`rounded-full px-2 py-0.5 transition ${
          locale === "zh"
            ? "bg-zinc-900 text-white"
            : "text-zinc-500 hover:text-zinc-800"
        }`}
      >
        {t.langZh}
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded-full px-2 py-0.5 transition ${
          locale === "en"
            ? "bg-zinc-900 text-white"
            : "text-zinc-500 hover:text-zinc-800"
        }`}
      >
        {t.langEn}
      </button>
    </div>
  );
}
