"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { AppSpec } from "@/lib/parse";
import { useI18n } from "@/components/I18nProvider";

type ForkButtonProps = {
  appId: string;
  title: string;
  data: string;
  blocks: AppSpec;
};

/** 基于分享应用 fork 新版本（写入 parentId 链）并跳转首页携带 seed */
export function ForkButton({ appId, title, data, blocks }: ForkButtonProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);

  return (
    <Button
      size="sm"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        try {
          const res = await fetch("/api/apps", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: `${title} (fork)`,
              summary: blocks.summary,
              data,
              blocks,
              parentId: appId,
              withToken: true,
            }),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || t.forkFailed);
          sessionStorage.setItem(
            "atoms-fork-seed",
            JSON.stringify({
              id: json.id,
              data,
              blocks,
            }),
          );
          router.push("/w/generate-report-app?fork=1");
        } catch (e) {
          alert(e instanceof Error ? e.message : t.forkFailed);
        } finally {
          setLoading(false);
        }
      }}
    >
      {loading ? t.forking : t.fork}
    </Button>
  );
}
