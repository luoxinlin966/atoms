"use client";

import { useEffect, useRef, useState } from "react";
import {
  SandpackProvider,
  SandpackLayout,
  SandpackCodeEditor,
  SandpackPreview,
  useSandpack,
} from "@codesandbox/sandpack-react";
import { generateCode } from "@/lib/codegen";
import { parseAppSpec, type AppSpec } from "@/lib/parse";
import { useI18n } from "@/components/I18nProvider";
import { cn } from "@/lib/utils";

type CodePreviewProps = {
  spec: AppSpec;
  editorHeight?: number;
  /** 编辑 app.json 且校验通过后回调（用于同步预览） */
  onSpecChange?: (spec: AppSpec) => void;
};

function JsonValidator({
  onSpecChange,
}: {
  onSpecChange?: (spec: AppSpec) => void;
}) {
  const { sandpack } = useSandpack();
  const { t } = useI18n();
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const lastEmitted = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const jsonCode = sandpack.files["/app.json"]?.code ?? "";

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!jsonCode.trim()) {
        setStatus("error");
        setMessage(t.jsonParseError);
        return;
      }
      let raw: unknown;
      try {
        raw = JSON.parse(jsonCode);
      } catch {
        setStatus("error");
        setMessage(t.jsonParseError);
        return;
      }
      const result = parseAppSpec(raw);
      if (!result.success) {
        setStatus("error");
        setMessage(result.error);
        return;
      }
      setStatus("ok");
      setMessage(t.jsonValid);
      const normalized = JSON.stringify(result.data);
      if (onSpecChange && normalized !== lastEmitted.current) {
        lastEmitted.current = normalized;
        onSpecChange(result.data);
      }
    }, 350);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [jsonCode, onSpecChange, t]);

  if (status === "idle") return null;

  return (
    <div
      className={cn(
        "border-t px-3 py-2 text-xs",
        status === "ok"
          ? "border-emerald-100 bg-emerald-50 text-emerald-700"
          : "border-red-100 bg-red-50 text-red-600",
      )}
    >
      <span className="font-medium">
        {status === "ok" ? "✓ app.json" : t.jsonInvalid}
      </span>
      {message ? (
        <span className="mt-0.5 block break-all opacity-90">{message}</span>
      ) : null}
    </div>
  );
}

export function CodePreview({
  spec,
  editorHeight = 480,
  onSpecChange,
}: CodePreviewProps) {
  // 父组件用 key remount；挂载后只保留初始三文件，避免编辑回写打断光标
  const [files] = useState(() => {
    const { html, js, json } = generateCode(spec);
    return {
      "/index.html": { code: html },
      "/app.js": { code: js },
      "/app.json": { code: json },
    };
  });

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <SandpackProvider
        template="static"
        theme="light"
        files={files}
        options={{
          activeFile: "/app.json",
          visibleFiles: ["/app.json", "/app.js", "/index.html"],
        }}
      >
        <SandpackLayout>
          <SandpackCodeEditor
            showLineNumbers
            wrapContent
            style={{ height: editorHeight }}
          />
          <SandpackPreview
            showNavigator={false}
            showOpenInCodeSandbox={false}
            style={{ height: editorHeight }}
          />
        </SandpackLayout>
        <JsonValidator onSpecChange={onSpecChange} />
      </SandpackProvider>
    </div>
  );
}
