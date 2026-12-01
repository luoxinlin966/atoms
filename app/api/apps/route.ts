import { NextRequest } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { appSpecSchema } from "@/lib/parse";

export const runtime = "nodejs";

const saveBodySchema = z.object({
  title: z.string().min(1).optional(),
  summary: z.string().optional().nullable(),
  data: z.string().default(""),
  blocks: z.union([appSpecSchema, z.string()]),
  parentId: z.string().optional().nullable(),
  userId: z.string().optional().nullable(),
  sessionId: z.string().optional().nullable(),
  /** 为分享链接生成 token */
  withToken: z.boolean().optional().default(true),
});

function newShareToken() {
  return randomBytes(12).toString("hex");
}

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = saveBodySchema.safeParse(json);
    if (!parsed.success) {
      return Response.json(
        { error: "请求体校验失败", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { data } = parsed;
    const spec =
      typeof data.blocks === "string"
        ? appSpecSchema.parse(JSON.parse(data.blocks))
        : data.blocks;

    if (data.parentId) {
      const parent = await prisma.app.findUnique({
        where: { id: data.parentId },
      });
      if (!parent) {
        return Response.json({ error: "parentId 不存在" }, { status: 400 });
      }
    }

    const app = await prisma.app.create({
      data: {
        title: data.title || spec.title,
        summary: data.summary ?? spec.summary ?? null,
        data: data.data,
        blocks: JSON.stringify(spec),
        parentId: data.parentId || null,
        userId: data.userId || null,
        sessionId: data.sessionId || null,
        shareToken: data.withToken ? newShareToken() : null,
      },
    });

    return Response.json({
      id: app.id,
      title: app.title,
      parentId: app.parentId,
      shareToken: app.shareToken,
    });
  } catch (error) {
    console.error("[api/apps POST]", error);
    const message =
      error instanceof Error ? error.message : "保存失败，请检查 DATABASE_URL";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    const versionsOf = req.nextUrl.searchParams.get("versionsOf");
    const token = req.nextUrl.searchParams.get("token");

    if (versionsOf) {
      // 沿 parent 链向上找到根，再列出整棵版本树（同根下所有节点按时间）
      let rootId = versionsOf;
      for (let i = 0; i < 20; i++) {
        const node = await prisma.app.findUnique({ where: { id: rootId } });
        if (!node?.parentId) break;
        rootId = node.parentId;
      }

      const all = await prisma.app.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          summary: true,
          parentId: true,
          createdAt: true,
          shareToken: true,
        },
      });

      // 过滤属于该根的版本链（BFS）
      const ids = new Set<string>([rootId]);
      let grew = true;
      while (grew) {
        grew = false;
        for (const a of all) {
          if (a.parentId && ids.has(a.parentId) && !ids.has(a.id)) {
            ids.add(a.id);
            grew = true;
          }
        }
      }

      const versions = all.filter((a) => ids.has(a.id));
      return Response.json({ rootId, versions });
    }

    if (token) {
      const app = await prisma.app.findUnique({ where: { shareToken: token } });
      if (!app) {
        return Response.json({ error: "无效分享 token" }, { status: 404 });
      }
      return Response.json(serializeApp(app));
    }

    if (!id) {
      return Response.json({ error: "缺少 id" }, { status: 400 });
    }

    const app = await prisma.app.findUnique({ where: { id } });
    if (!app) {
      return Response.json({ error: "未找到应用" }, { status: 404 });
    }

    return Response.json(serializeApp(app));
  } catch (error) {
    console.error("[api/apps GET]", error);
    const message =
      error instanceof Error ? error.message : "读取失败，请检查 DATABASE_URL";
    return Response.json({ error: message }, { status: 500 });
  }
}

function serializeApp(app: {
  id: string;
  title: string;
  summary: string | null;
  data: string;
  blocks: string;
  parentId: string | null;
  shareToken: string | null;
  createdAt: Date;
}) {
  let blocks: unknown = null;
  try {
    blocks = JSON.parse(app.blocks);
  } catch {
    blocks = null;
  }
  return {
    id: app.id,
    title: app.title,
    summary: app.summary,
    data: app.data,
    blocks,
    parentId: app.parentId,
    shareToken: app.shareToken,
    createdAt: app.createdAt,
  };
}
