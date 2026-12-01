import { NextRequest } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({
  url: z.string().url(),
});

/** 拉取公开 JSON/CSV URL，作为多数据源输入 */
export async function POST(req: NextRequest) {
  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return Response.json({ error: "URL 无效" }, { status: 400 });
    }

    const { url } = parsed.data;
    const host = new URL(url).hostname;
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".local")
    ) {
      return Response.json({ error: "不允许拉取本地地址" }, { status: 400 });
    }

    const res = await fetch(url, {
      headers: { Accept: "application/json,text/csv,text/plain,*/*" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return Response.json(
        { error: `拉取失败 HTTP ${res.status}` },
        { status: 502 },
      );
    }

    const text = await res.text();
    if (text.length > 1_500_000) {
      return Response.json({ error: "内容过大（>1.5MB）" }, { status: 413 });
    }

    return Response.json({
      contentType: res.headers.get("content-type"),
      data: text,
    });
  } catch (error) {
    console.error("[api/fetch-data]", error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : "拉取失败",
      },
      { status: 500 },
    );
  }
}
