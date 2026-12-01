"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isDataUIPart, type UIMessage } from "ai";
import { DataInput } from "@/components/DataInput";
import {
  ChatPanel,
  type AgentStepState,
  type UiPhase,
} from "@/components/ChatPanel";
import { AGENT_STEPS } from "@/lib/agent-steps";
import { AppRenderer } from "@/components/AppRenderer";
import { CodePreview } from "@/components/CodePreview";
import { DataSourceEditor } from "@/components/DataSourceEditor";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { BlockReorder } from "@/components/BlockReorder";
import {
  SessionHistory,
  type SessionListItem,
} from "@/components/SessionHistory";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { extractAppSpec, normalizeUserData, type AppSpec } from "@/lib/parse";
import {
  buildIteratePrompt,
  describeDiff,
  diffBlocks,
} from "@/lib/diff-blocks";
import { downloadAppZip } from "@/lib/export-zip";
import { useUserId } from "@/hooks/useUserId";
import { useI18n } from "@/components/I18nProvider";
import { LangSwitch } from "@/components/LangSwitch";
import { buildShareUrl } from "@/lib/share-base";

function messageText(message: UIMessage | undefined): string {
  if (!message) return "";
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

function buildGeneratePrompt(
  data: string,
  skillId: string,
  intent?: string,
) {
  const normalized = normalizeUserData(data);
  const intentBlock = intent?.trim()
    ? ["", "【用户意图】", intent.trim()]
    : [];
  if (skillId === "compare-dashboard") {
    return [
      "请基于以下【基准 BASELINE】与【对比 COMPARE】两份数据，按角色链生成对比看板 blocks JSON（差异指标、双系列图、变化洞察）。",
      "",
      "【用户数据】",
      normalized,
      ...intentBlock,
    ].join("\n");
  }
  return [
    "请基于以下用户数据，按角色链完成分析并生成 blocks 应用 JSON。",
    "",
    "【用户数据】",
    normalized,
    ...intentBlock,
  ].join("\n");
}

type AtomsStudioProps = {
  skillId?: string;
  skillName?: string;
  skillDescription?: string;
};

export function AtomsStudio({
  skillId = "generate-report-app",
  skillName,
  skillDescription,
}: AtomsStudioProps = {}) {
  const { t } = useI18n();
  const { userId, ready: userReady } = useUserId();
  const skillIdRef = useRef(skillId);
  skillIdRef.current = skillId;
  const [phase, setPhase] = useState<UiPhase>("idle");
  const [data, setData] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [spec, setSpec] = useState<AppSpec | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<"app" | "data" | "code">("app");
  const [repairNote, setRepairNote] = useState<string | null>(null);
  const [repairing, setRepairing] = useState(false);
  const [stepStates, setStepStates] = useState<AgentStepState[]>([]);
  const [savedAppId, setSavedAppId] = useState<string | null>(null);
  const [versions, setVersions] = useState<
    { id: string; title: string; createdAt: string; parentId: string | null }[]
  >([]);
  const [diffNote, setDiffNote] = useState<string | null>(null);
  const [showLayout, setShowLayout] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [inputResetKey, setInputResetKey] = useState(0);
  const [codeMountKey, setCodeMountKey] = useState(0);
  const [ephemeral, setEphemeral] = useState(false);
  const prevSpecRef = useRef<AppSpec | null>(null);
  const dataRef = useRef(data);
  const specRef = useRef(spec);
  const sessionIdRef = useRef<string | null>(null);
  const tRef = useRef(t);
  dataRef.current = data;
  specRef.current = spec;
  sessionIdRef.current = sessionId;
  tRef.current = t;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({
          data: dataRef.current,
          spec: specRef.current,
          skillId: skillIdRef.current,
        }),
      }),
    [],
  );

  const applySpec = useCallback((next: AppSpec) => {
    if (prevSpecRef.current) {
      setDiffNote(describeDiff(diffBlocks(prevSpecRef.current, next)));
    }
    prevSpecRef.current = next;
    setSpec(next);
    setPhase("done");
    setErrorMessage(null);
    setView("app");
    setCodeMountKey((k) => k + 1);
  }, []);

  /** 代码视图编辑 app.json 后同步，不切换 tab、不重挂载 Sandpack */
  const applySpecFromCode = useCallback((next: AppSpec) => {
    prevSpecRef.current = next;
    setSpec(next);
    setPhase("done");
    setErrorMessage(null);
  }, []);

  const refreshSessions = useCallback(async () => {
    if (!userId) return;
    setSessionsLoading(true);
    try {
      const res = await fetch(`/api/sessions?userId=${encodeURIComponent(userId)}`);
      const json = await res.json();
      if (res.ok) setSessions(json.sessions || []);
    } catch {
      /* ignore */
    } finally {
      setSessionsLoading(false);
    }
  }, [userId]);

  const persistSession = useCallback(
    async (nextSpec: AppSpec) => {
      if (!userId) return;
      try {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            id: sessionIdRef.current || undefined,
            title: nextSpec.title,
            summary: nextSpec.summary,
            data: dataRef.current,
            blocks: nextSpec,
          }),
        });
        const json = await res.json();
        if (!res.ok) return;
        if (json.id && json.id !== sessionIdRef.current) {
          setSessionId(json.id);
          sessionIdRef.current = json.id;
        }
        void refreshSessions();
      } catch {
        /* ignore auto-save errors */
      }
    },
    [userId, refreshSessions],
  );

  useEffect(() => {
    if (userReady && userId) void refreshSessions();
  }, [userReady, userId, refreshSessions]);

  // 生成/迭代完成后自动写入历史会话（炫技示例等 ephemeral 不入库）
  useEffect(() => {
    if (!userId || phase !== "done" || !spec || ephemeral) return;
    const timer = setTimeout(() => {
      void persistSession(spec);
    }, 500);
    return () => clearTimeout(timer);
  }, [userId, phase, spec, persistSession, ephemeral]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("atoms-fork-seed");
      if (!raw) return;
      sessionStorage.removeItem("atoms-fork-seed");
      const seed = JSON.parse(raw) as {
        id?: string;
        data?: string;
        blocks?: AppSpec;
      };
      if (seed.data) setData(seed.data);
      if (seed.blocks) applySpec(seed.blocks);
      if (seed.id) setSavedAppId(seed.id);
      setRepairNote(t.forkedNote);
    } catch {
      /* ignore */
    }
  }, [applySpec, t]);

  const { messages, sendMessage, status, stop, setMessages, error } = useChat({
    transport,
    onData: (part) => {
      if (!isDataUIPart(part)) return;
      if (part.type === "data-app") {
        applySpec(part.data as AppSpec);
        return;
      }
      if (part.type === "data-step") {
        const d = part.data as {
          index: number;
          status: AgentStepState["status"];
        };
        setStepStates((prev) => {
          const next = [...prev];
          const idx = next.findIndex((s) => s.index === d.index);
          if (idx >= 0) next[idx] = { index: d.index, status: d.status };
          else next.push({ index: d.index, status: d.status });
          return next.sort((a, b) => a.index - b.index);
        });
        return;
      }
      if (part.type === "data-repair") {
        const d = part.data as { message?: string; status?: string };
        if (d.message) setRepairNote(d.message);
        return;
      }
      if (part.type === "data-error") {
        const msg =
          (part.data as { message?: string })?.message ||
          tRef.current.validateFailed;
        setErrorMessage(msg);
        setPhase("error");
      }
    },
    onError: (err) => {
      setErrorMessage(err.message || tRef.current.requestFailed);
      setPhase("error");
    },
    onFinish: ({ message, isAbort, isError }) => {
      if (isAbort || isError) return;
      // data-app 已成功时不要覆盖为 error
      setPhase((prev) => {
        if (prev === "done") return prev;
        const parsed = extractAppSpec(messageText(message));
        if (parsed) {
          setSpec(parsed);
          setErrorMessage(null);
          setView("app");
          return "done";
        }
        setErrorMessage((e) => e ?? tRef.current.parseFailed);
        return "error";
      });
    },
  });

  const openSession = useCallback(
    async (id: string) => {
      if (!userId) return;
      const res = await fetch(
        `/api/sessions?id=${encodeURIComponent(id)}&userId=${encodeURIComponent(userId)}`,
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMessage(json.error || t.loadSessionFailed);
        return;
      }
      setSessionId(json.id);
      sessionIdRef.current = json.id;
      setEphemeral(false);
      setData(json.data || "");
      setMessages([]);
      setShareUrl(null);
      setDiffNote(null);
      if (json.blocks) applySpec(json.blocks as AppSpec);
      setRepairNote(t.openedSession(json.title));
    },
    [userId, applySpec, setMessages, t],
  );

  const deleteSession = useCallback(
    async (id: string) => {
      if (!userId) return;
      const res = await fetch(
        `/api/sessions?id=${encodeURIComponent(id)}&userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || t.deleteFailed);
        return;
      }
      if (sessionIdRef.current === id) {
        setSessionId(null);
        sessionIdRef.current = null;
        setPhase("idle");
        setSpec(null);
        setData("");
        setMessages([]);
        prevSpecRef.current = null;
      }
      void refreshSessions();
    },
    [userId, refreshSessions, setMessages, t],
  );

  const streamingText = useMemo(() => {
    const lastAssistant = [...messages]
      .reverse()
      .find((m) => m.role === "assistant");
    return messageText(lastAssistant);
  }, [messages]);

  const analyzing = status === "submitted" || status === "streaming";

  const startGenerate = useCallback(
    async (raw?: string, opts?: { intent?: string }) => {
      const payload = (raw ?? data).trim();
      if (!payload) return;

      setData(payload);
      setPhase("analyzing");
      setErrorMessage(null);
      setRepairNote(null);
      setShareUrl(null);
      setSpec(null);
      setEphemeral(false);
      // 新生成 = 新会话
      setSessionId(null);
      sessionIdRef.current = null;
      setStepStates(
        AGENT_STEPS.map((_, i) => ({ index: i, status: "pending" as const })),
      );
      setMessages([]);

      await sendMessage({
        text: buildGeneratePrompt(payload, skillId, opts?.intent),
      });
    },
    [data, sendMessage, setMessages, skillId],
  );

  const handleRuntimeRepair = useCallback(
    async (runtimeError: string) => {
      if (!spec) throw new Error(t.noAppToRepair);
      setRepairing(true);
      setRepairNote(t.runtimeRepairing);
      try {
        const res = await fetch("/api/repair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            spec,
            runtimeError,
            userData: data,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || t.autoFixFailed);
        }
        applySpec(json.spec as AppSpec);
        setRepairNote(t.runtimeRepaired(json.attempts));
      } catch (e) {
        setErrorMessage(e instanceof Error ? e.message : t.autoFixFailed);
        throw e;
      } finally {
        setRepairing(false);
      }
    },
    [spec, data, applySpec, t],
  );

  const sendIterate = useCallback(async () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatInput("");
    setEphemeral(false);
    setPhase("analyzing");
    setErrorMessage(null);
    setStepStates(
      AGENT_STEPS.map((_, i) => ({ index: i, status: "pending" as const })),
    );
    if (!spec) return;
    await sendMessage({
      text: buildIteratePrompt({ intent: text, data, current: spec }),
    });
  }, [chatInput, sendMessage, spec, data]);

  const handleSave = useCallback(async () => {
    if (!spec) return;
    setSaving(true);
    setShareUrl(null);
    try {
      const res = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: spec.title,
          summary: spec.summary,
          data,
          blocks: spec,
          parentId: savedAppId,
          userId,
          sessionId,
          withToken: true,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `${t.saveFailedDb} (${res.status})`);
      }
      const json = (await res.json()) as {
        id: string;
        shareToken?: string | null;
      };
      setSavedAppId(json.id);
      const url = buildShareUrl(json.id, json.shareToken);
      setShareUrl(url);
      await navigator.clipboard.writeText(url).catch(() => undefined);
      const verRes = await fetch(`/api/apps?versionsOf=${json.id}`);
      if (verRes.ok) {
        const verJson = await verRes.json();
        setVersions(verJson.versions || []);
      }
    } catch (e) {
      setErrorMessage(
        e instanceof Error ? e.message : t.saveFailedDb,
      );
    } finally {
      setSaving(false);
    }
  }, [spec, data, savedAppId, userId, sessionId, t]);

  const loadVersion = useCallback(async (id: string) => {
    const res = await fetch(`/api/apps?id=${id}`);
    if (!res.ok) {
      setErrorMessage(t.loadVersionFailed);
      return;
    }
    const json = await res.json();
    if (json.blocks) {
      applySpec(json.blocks as AppSpec);
      setSavedAppId(json.id);
      if (json.data) setData(json.data);
    }
  }, [applySpec, t]);

  const resetToIdle = () => {
    stop();
    setPhase("idle");
    setSpec(null);
    setData("");
    setChatInput("");
    setErrorMessage(null);
    setRepairNote(null);
    setDiffNote(null);
    setShareUrl(null);
    setSavedAppId(null);
    setVersions([]);
    setStepStates([]);
    setShowLayout(false);
    setSessionId(null);
    sessionIdRef.current = null;
    setEphemeral(false);
    setMessages([]);
    prevSpecRef.current = null;
    setInputResetKey((k) => k + 1);
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--hairline)] bg-white/70 px-4 backdrop-blur-md md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="shrink-0 text-xs text-zinc-500 hover:text-zinc-900"
          >
            ← {t.backToSkills}
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold tracking-tight md:text-xl">
              {skillName || "Atoms"}
            </h1>
            <p className="truncate text-[11px] text-zinc-400">
              {skillDescription || t.brandSub}
            </p>
          </div>
          {userId ? (
            <span
              className="hidden max-w-[120px] truncate rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-500 lg:inline"
              title={userId}
            >
              {userId.slice(0, 14)}…
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LangSwitch />
          {versions.length > 0 ? (
            <div className="mr-1 hidden items-center gap-1 md:flex">
              {versions.slice(-4).map((v, i) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => loadVersion(v.id)}
                  className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                    v.id === savedAppId
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  v{versions.length - Math.min(versions.length, 4) + i + 1}
                </button>
              ))}
            </div>
          ) : null}
          {phase !== "idle" ? (
            <Button variant="ghost" size="sm" onClick={resetToIdle}>
              {t.newSession}
            </Button>
          ) : null}
          {phase === "done" && spec ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadAppZip(spec, `${spec.title || "atoms"}.zip`)
                }
              >
                {t.export}
              </Button>
              <Button size="sm" disabled={saving} onClick={handleSave}>
                {saving ? t.sharing : t.share}
              </Button>
            </>
          ) : null}
        </div>
      </header>

      {(repairNote || diffNote || shareUrl || phase === "error" || error) && (
        <div className="space-y-2 border-b border-[var(--hairline)] bg-white/60 px-4 py-2 md:px-6">
          {repairNote ? (
            <p className="text-xs text-zinc-600">
              <span className="font-medium text-zinc-900">{t.repairLabel}</span>
              {repairNote}
            </p>
          ) : null}
          {diffNote ? (
            <p className="text-xs text-zinc-600">
              <span className="font-medium text-zinc-900">Diff · </span>
              {diffNote}
            </p>
          ) : null}
          {shareUrl ? (
            <p className="truncate text-xs text-zinc-600">
              <span className="font-medium text-zinc-900">{t.sharedLabel}</span>
              <a className="underline decoration-zinc-300 underline-offset-2" href={shareUrl}>
                {shareUrl}
              </a>
            </p>
          ) : null}
          {(phase === "error" || error) && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-red-600">
              <span>{errorMessage || error?.message || t.unknownError}</span>
              <Button size="xs" variant="outline" onClick={() => startGenerate()}>
                {t.retry}
              </Button>
              <Button size="xs" variant="ghost" onClick={resetToIdle}>
                {t.backExamples}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="grid min-h-0 flex-1 lg:grid-cols-[320px_1fr]">
        <aside className="atoms-panel flex min-h-0 flex-col overflow-hidden border-r border-[var(--hairline)] lg:rounded-none">
          {(phase === "idle" || phase === "error") && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="shrink-0 border-b border-[var(--hairline)] p-3 md:px-4 md:pt-4 md:pb-3">
                <SessionHistory
                  sessions={sessions}
                  activeId={sessionId}
                  loading={sessionsLoading || !userReady}
                  onSelect={(id) => void openSession(id)}
                  onDelete={(id) => void deleteSession(id)}
                  onRefresh={() => void refreshSessions()}
                />
              </div>
              <div className="min-h-0 flex-1 p-3 md:p-4">
                <DataInput
                  key={inputResetKey}
                  mode={
                    skillId === "compare-dashboard" ? "compare" : "single"
                  }
                  value={data}
                  onChange={setData}
                  onGenerate={(opts) => startGenerate(undefined, opts)}
                  onGenerateWithData={(d, opts) => startGenerate(d, opts)}
                  showShowcase={skillId !== "compare-dashboard"}
                  onLoadShowcase={(d, s) => {
                    setData(d);
                    setSessionId(null);
                    sessionIdRef.current = null;
                    setEphemeral(true);
                    applySpec(s);
                    setRepairNote(t.showcaseLoaded);
                  }}
                  disabled={analyzing}
                />
              </div>
            </div>
          )}

          {phase !== "idle" && phase !== "error" ? (
            <>
              <div className="shrink-0 border-b border-[var(--hairline)] p-3 md:px-4 md:pt-4 md:pb-3">
                <SessionHistory
                  sessions={sessions}
                  activeId={sessionId}
                  loading={sessionsLoading || !userReady}
                  onSelect={(id) => void openSession(id)}
                  onDelete={(id) => void deleteSession(id)}
                  onRefresh={() => void refreshSessions()}
                />
              </div>
              <div className="min-h-0 flex-1">
                <ChatPanel
                  phase={analyzing ? "analyzing" : phase}
                  streamingText={streamingText}
                  input={chatInput}
                  onInputChange={setChatInput}
                  onSend={sendIterate}
                  onStop={() => stop()}
                  disabled={!spec && phase !== "done"}
                  stepStates={stepStates}
                />
              </div>
            </>
          ) : null}
        </aside>

        <main className="relative min-h-0 overflow-hidden p-3 md:p-5">
          <div className="atoms-canvas flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
            {phase === "idle" ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
                  {t.emptyCanvasTitle}
                </p>
                <p className="max-w-md text-sm leading-relaxed text-zinc-500">
                  {t.emptyCanvasDesc}
                </p>
              </div>
            ) : null}

            {phase === "analyzing" && !spec ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
                <p className="text-sm font-medium text-zinc-800">{t.generating}</p>
                <p className="text-xs text-zinc-500">{t.agentChain}</p>
              </div>
            ) : null}

            {(phase === "done" || (phase === "analyzing" && spec)) && spec ? (
              <ErrorBoundary
                onRepair={handleRuntimeRepair}
                onReset={() => setSpec({ ...spec })}
              >
                <Tabs
                  value={view}
                  onValueChange={(v) => setView(v as "app" | "data" | "code")}
                  className="flex h-full min-h-0 flex-col"
                >
                  <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--hairline)] px-4 py-2.5">
                    <TabsList className="h-8 bg-zinc-100/80">
                      <TabsTrigger value="app" className="text-xs">
                        {t.preview}
                      </TabsTrigger>
                      <TabsTrigger value="data" className="text-xs">
                        {t.dataSource}
                      </TabsTrigger>
                      <TabsTrigger value="code" className="text-xs">
                        {t.code}
                      </TabsTrigger>
                    </TabsList>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => setShowLayout((v) => !v)}
                      >
                        {showLayout ? t.layoutHide : t.layout}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={repairing}
                        onClick={() =>
                          handleRuntimeRepair(t.manualRepairPrompt)
                        }
                      >
                        {repairing ? t.fixing : t.fix}
                      </Button>
                    </div>
                  </div>
                  <TabsContent
                    value="app"
                    className="mt-0 min-h-0 flex-1 overflow-y-auto p-5 md:p-8"
                  >
                    {showLayout ? (
                      <div className="mb-6">
                        <BlockReorder
                          spec={spec}
                          onChange={(next) => {
                            setSpec(next);
                            prevSpecRef.current = next;
                          }}
                        />
                      </div>
                    ) : null}
                    <AppRenderer spec={spec} />
                  </TabsContent>
                  <TabsContent
                    value="data"
                    className="mt-0 min-h-0 flex-1 overflow-y-auto p-5 md:p-8"
                  >
                    <DataSourceEditor
                      data={data}
                      onChange={setData}
                      disabled={analyzing}
                    />
                  </TabsContent>
                  <TabsContent
                    value="code"
                    className="mt-0 min-h-0 flex-1 overflow-y-auto p-4"
                  >
                    <CodePreview
                      key={codeMountKey}
                      spec={spec}
                      onSpecChange={applySpecFromCode}
                    />
                  </TabsContent>
                </Tabs>
              </ErrorBoundary>
            ) : null}

            {phase === "error" && !spec ? (
              <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                {t.generateFailed}
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
