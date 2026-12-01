import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { appSpecSchema } from "@/lib/parse";

export const runtime = "nodejs";

const upsertSchema = z.object({
  userId: z.string().min(8),
  id: z.string().optional(),
  title: z.string().min(1).optional(),
  summary: z.string().optional().nullable(),
  data: z.string().default(""),
  blocks: z.union([appSpecSchema, z.string()]),
});

function parseBlocks(blocks: unknown) {
  if (typeof blocks === "string") {
    return appSpecSchema.parse(JSON.parse(blocks));
  }
  return appSpecSchema.parse(blocks);
}

/** GET ?userId= 列出该指纹用户的会话；?id=&userId= 取单条 */
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get("userId");
    const id = req.nextUrl.searchParams.get("id");

    if (!userId) {
      return Response.json({ error: "缺少 userId" }, { status: 400 });
    }

    if (id) {
      const session = await prisma.session.findFirst({
        where: { id, userId },
      });
      if (!session) {
        return Response.json({ error: "会话不存在" }, { status: 404 });
      }
      let blocks: unknown = null;
      try {
        blocks = JSON.parse(session.blocks);
      } catch {
        blocks = null;
      }
      return Response.json({ ...session, blocks });
    }

    const sessions = await prisma.session.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        summary: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return Response.json({ sessions });
  } catch (error) {
    console.error("[api/sessions GET]", error);
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "读取会话失败，请先 pnpm db:push",
      },
      { status: 500 },
    );
  }
}

/** POST 创建或更新会话（自动保存历史） */
export async function POST(req: NextRequest) {
  try {
    const parsed = upsertSchema.safeParse(await req.json());
    if (!parsed.success) {
      return Response.json(
        { error: "请求体无效", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { userId, id, data } = parsed.data;
    const spec = parseBlocks(parsed.data.blocks);
    const title = parsed.data.title || spec.title;
    const summary = parsed.data.summary ?? spec.summary ?? null;
    const blocksStr = JSON.stringify(spec);

    if (id) {
      const existing = await prisma.session.findFirst({
        where: { id, userId },
      });
      if (!existing) {
        return Response.json({ error: "会话不存在或无权访问" }, { status: 404 });
      }
      const updated = await prisma.session.update({
        where: { id },
        data: { title, summary, data, blocks: blocksStr },
      });
      return Response.json({ id: updated.id, title: updated.title, updated: true });
    }

    const created = await prisma.session.create({
      data: {
        userId,
        title,
        summary,
        data,
        blocks: blocksStr,
      },
    });

    return Response.json({ id: created.id, title: created.title, updated: false });
  } catch (error) {
    console.error("[api/sessions POST]", error);
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "保存会话失败，请先 pnpm db:push",
      },
      { status: 500 },
    );
  }
}

/** DELETE ?id=&userId= 删除会话 */
export async function DELETE(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get("userId");
    const id = req.nextUrl.searchParams.get("id");
    if (!userId || !id) {
      return Response.json({ error: "缺少 id 或 userId" }, { status: 400 });
    }

    const existing = await prisma.session.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      return Response.json({ error: "会话不存在或无权删除" }, { status: 404 });
    }

    // 解除关联 App，再删会话
    await prisma.app.updateMany({
      where: { sessionId: id },
      data: { sessionId: null },
    });
    await prisma.session.delete({ where: { id } });

    return Response.json({ ok: true, id });
  } catch (error) {
    console.error("[api/sessions DELETE]", error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : "删除失败",
      },
      { status: 500 },
    );
  }
}
