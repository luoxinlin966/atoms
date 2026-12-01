import { z } from "zod";
import { getModel } from "@/lib/llm";
import { repairAppLoop } from "@/lib/repair";
import { validateAppPayload } from "@/lib/validate-app";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  spec: z.unknown().optional(),
  brokenText: z.string().optional(),
  runtimeError: z.string().min(1),
  userData: z.string().optional(),
});

/**
 * 运行时修复：前端 ErrorBoundary / 渲染失败时调用
 * 把 runtimeError + 当前 spec 喂回模型，返回修复后的 AppSpec
 */
export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return Response.json(
        { error: "请求体无效", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { spec, brokenText, runtimeError, userData } = parsed.data;
    const model = getModel();

    const baseline =
      spec !== undefined
        ? validateAppPayload(spec)
        : {
            ok: false as const,
            raw: null,
            issues: [
              {
                code: "runtime",
                path: "root",
                message: "前端运行时错误，需修复应用 JSON",
              },
            ],
          };

    const repaired = await repairAppLoop({
      model,
      brokenSpec: spec,
      brokenText,
      issues: baseline.ok
        ? [
            {
              code: "runtime",
              path: "root",
              message: runtimeError,
            },
          ]
        : baseline.issues,
      runtimeError,
      userDataHint: userData,
      maxAttempts: 2,
      abortSignal: req.signal,
    });

    if (!repaired.spec) {
      return Response.json(
        {
          error: "自动修复失败",
          issues: repaired.issues,
          attempts: repaired.attempts,
        },
        { status: 422 },
      );
    }

    return Response.json({
      spec: repaired.spec,
      attempts: repaired.attempts,
      warnings: repaired.issues,
    });
  } catch (error) {
    console.error("[api/repair]", error);
    const message =
      error instanceof Error ? error.message : "修复服务异常";
    return Response.json({ error: message }, { status: 500 });
  }
}
