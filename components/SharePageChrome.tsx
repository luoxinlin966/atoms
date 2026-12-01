"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppRenderer } from "@/components/AppRenderer";
import { CodePreview } from "@/components/CodePreview";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ForkButton } from "@/components/ForkButton";
import { LangSwitch } from "@/components/LangSwitch";
import { useI18n } from "@/components/I18nProvider";
import type { AppSpec } from "@/lib/parse";

type Props = {
  appId: string;
  title: string;
  summary: string | null;
  data: string;
  spec: AppSpec;
};

export function SharePageChrome({
  appId,
  title,
  summary,
  data,
  spec,
}: Props) {
  const { t } = useI18n();

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {t.shareReadonly}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
          {summary ? (
            <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LangSwitch />
          <ForkButton appId={appId} title={title} data={data} blocks={spec} />
          <Link href="/">
            <Button variant="outline" size="sm">
              {t.makeOwn}
            </Button>
          </Link>
        </div>
      </header>

      <ErrorBoundary>
        <Tabs defaultValue="app">
          <TabsList>
            <TabsTrigger value="app">{t.appView}</TabsTrigger>
            <TabsTrigger value="code">{t.codeView}</TabsTrigger>
          </TabsList>
          <TabsContent value="app" className="mt-4">
            <AppRenderer spec={spec} />
          </TabsContent>
          <TabsContent value="code" className="mt-4">
            <CodePreview spec={spec} />
          </TabsContent>
        </Tabs>
      </ErrorBoundary>
    </div>
  );
}
