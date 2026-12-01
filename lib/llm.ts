import { createOpenAI } from "@ai-sdk/openai";

/** 共享 LLM 客户端：DeepSeek 等兼容服务必须走 chat completions */
export function getModel() {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new Error("缺少 LLM_API_KEY，请在 .env 中配置");
  }

  const openai = createOpenAI({
    apiKey,
    baseURL: process.env.LLM_BASE_URL || "https://api.deepseek.com",
    name: "deepseek",
  });

  return openai.chat(process.env.LLM_MODEL || "deepseek-chat");
}

export type LlmModel = ReturnType<typeof getModel>;
