"use client";

import { useMemo } from "react";
import { AGENT_STEPS } from "@/lib/agent-steps";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/I18nProvider";

export type UiPhase = "idle" | "analyzing" | "done" | "error";

export type AgentStepState = {
  index: number;
  status: "pending" | "running" | "done" | "error";
};

type ChatPanelProps = {
  phase: UiPhase;
  streamingText: string;
  input: string;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onStop?: () => void;
  disabled?: boolean;
  placeholder?: string;
  stepStates?: AgentStepState[];
};

function activeStepIndex(text: string): number {
  let idx = -1;
  AGENT_STEPS.forEach((step, i) => {
    if (text.includes(step.marker)) idx = i;
  });
  return idx;
}

export function ChatPanel({
  phase,
  streamingText,
  input,
  onInputChange,
  onSend,
  onStop,
  disabled,
  placeholder,
  stepStates,
}: ChatPanelProps) {
  const { t } = useI18n();
  const roleLabels = [t.roleAnalyst, t.roleDesigner, t.roleEngineer];

  const stepIdx = useMemo(() => {
    if (stepStates?.length) {
      const running = stepStates.find((s) => s.status === "running");
      if (running) return running.index;
      const done = [...stepStates].reverse().find((s) => s.status === "done");
      return done?.index ?? -1;
    }
    return activeStepIndex(streamingText);
  }, [streamingText, stepStates]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pt-3 md:px-4">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
            {t.agents}
          </p>
          <div className="flex flex-col gap-1.5">
            {AGENT_STEPS.map((step, i) => {
              const state = stepStates?.find((s) => s.index === i)?.status;
              const lit =
                state === "done" ||
                state === "running" ||
                (!stepStates &&
                  (phase === "done" ||
                    (phase === "analyzing" && i <= Math.max(stepIdx, 0))));
              const current =
                state === "running" ||
                (!stepStates &&
                  phase === "analyzing" &&
                  i === Math.max(stepIdx, 0));
              const errored = state === "error";
              return (
                <div
                  key={step.role}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition",
                    current && "bg-zinc-900 text-white",
                    lit && !current && !errored && "text-zinc-800",
                    !lit && !errored && "text-zinc-400",
                    errored && "bg-red-50 text-red-600",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold",
                      current
                        ? "bg-white/15"
                        : lit
                          ? "bg-zinc-200 text-zinc-700"
                          : "bg-zinc-100",
                    )}
                  >
                    {state === "done" ? "✓" : i + 1}
                  </span>
                  <span className="font-medium">{roleLabels[i] ?? step.role}</span>
                  {state === "running" ? (
                    <span className="ml-auto text-[10px] opacity-70">
                      {t.running}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-50/80 p-3">
          {phase === "idle" && !streamingText ? (
            <p className="text-sm text-zinc-400">{t.thinkingPlaceholder}</p>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-[13px] leading-6 text-zinc-700">
              {streamingText || (phase === "analyzing" ? t.connecting : "")}
            </pre>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-[var(--hairline)] bg-[color-mix(in_oklab,var(--sidebar)_96%,white)] p-3 md:p-4">
        <Textarea
          value={input}
          disabled={disabled || phase === "analyzing"}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={placeholder ?? t.iteratePlaceholder}
          className="min-h-[84px] resize-none rounded-xl border-zinc-200 bg-white text-sm shadow-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              onSend();
            }
          }}
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[10px] text-zinc-400">⌘/Ctrl + Enter</span>
          <div className="flex gap-2">
            {phase === "analyzing" && onStop ? (
              <Button size="sm" variant="ghost" onClick={onStop}>
                {t.stop}
              </Button>
            ) : null}
            <Button
              size="sm"
              disabled={disabled || phase === "analyzing" || !input.trim()}
              onClick={onSend}
            >
              {t.send}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
