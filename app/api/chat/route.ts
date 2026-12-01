import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from "ai";
import { getModel } from "@/lib/llm";
import { parsePipelineIntent } from "@/lib/agent-pipeline";
import {
  ensureSkillsRegistered,
  getSkill,
  runSkill,
  type GenerateReportAppOutput,
} from "@/lib/skills";
import { extractAppSpec, type AppSpec } from "@/lib/parse";

export const runtime = "nodejs";
export const maxDuration = 120;

ensureSkillsRegistered();

function lastUserText(messages: UIMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  if (!last) return "";
  return last.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages = (body.messages ?? []) as UIMessage[];
    const clientSpec = body.spec as AppSpec | undefined;
    const clientData = typeof body.data === "string" ? body.data : "";
    const skillId =
      typeof body.skillId === "string" && body.skillId
        ? body.skillId
        : "generate-report-app";

    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "messages 不能为空" }, { status: 400 });
    }

    const skill = getSkill(skillId);
    if (!skill) {
      return Response.json({ error: `未知 skill: ${skillId}` }, { status: 400 });
    }
    if (skill.outputKind !== "app-spec") {
      return Response.json(
        {
          error: `Skill「${skill.name}」不走流式生成，请在对应工作台直接运行`,
        },
        { status: 400 },
      );
    }

    const model = getModel();
    const userText = lastUserText(messages);
    const intent = parsePipelineIntent(userText);

    const userData = clientData || intent.userData || userText;
    const currentSpec = clientSpec || intent.currentSpec;

    if (intent.mode === "iterate" && !currentSpec) {
      return Response.json(
        {
          error:
            "迭代缺少当前应用上下文（spec）。请先打开历史会话或生成应用后再修改。",
        },
        { status: 400 },
      );
    }

    const stream = createUIMessageStream({
      originalMessages: messages,
      execute: async ({ writer }) => {
        const isIterate = intent.mode === "iterate" && !!currentSpec;

        writer.write({
          type: "data-pipeline",
          id: "pipeline",
          data: {
            mode: isIterate ? "iterate" : "generate",
            skill: skillId,
            engine: isIterate ? "iterate-engineer" : "hard-agent",
            steps: isIterate ? 1 : 3,
            hasContext: Boolean(currentSpec),
          },
        });

        const result = await runSkill<
          {
            userData: string;
            userIntent?: string;
            iterate?: { intent: string; currentSpec: AppSpec };
          },
          GenerateReportAppOutput
        >(
          skillId,
          {
            userData,
            userIntent: isIterate ? undefined : intent.userIntent,
            iterate: isIterate
              ? {
                  intent: intent.intent || userText,
                  currentSpec: currentSpec!,
                }
              : undefined,
          },
          {
            writer,
            model,
            abortSignal: req.signal,
          },
        );

        if (result.spec) {
          writer.write({
            type: "data-app",
            id: "app-spec",
            data: result.spec,
          });
        } else {
          const fallback = extractAppSpec(result.engineer);
          if (fallback) {
            writer.write({
              type: "data-app",
              id: "app-spec",
              data: fallback,
            });
          } else {
            writer.write({
              type: "data-error",
              id: "app-error",
              data: {
                message:
                  "多 Agent 流水线未能产出合法 blocks JSON，请重试或换用示例数据",
              },
            });
          }
        }
      },
      onError: (error) => {
        console.error("[api/chat]", error);
        return error instanceof Error ? error.message : "生成失败，请稍后重试";
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    console.error("[api/chat]", error);
    const message =
      error instanceof Error ? error.message : "服务异常，请稍后重试";
    return Response.json({ error: message }, { status: 500 });
  }
}
