import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { parseAppSpec } from "@/lib/parse";
import { Button } from "@/components/ui/button";
import { SharePageChrome } from "@/components/SharePageChrome";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
};

export default async function SharePage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { token } = await searchParams;

  let app;
  try {
    app = await prisma.app.findUnique({ where: { id } });
  } catch (error) {
    console.error("[s/[id]]", error);
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">无法连接数据库</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          请配置 DATABASE_URL 并执行 pnpm db:push。
        </p>
        <div className="mt-6">
          <Link href="/">
            <Button>返回首页</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!app) notFound();

  if (app.shareToken && app.shareToken !== token) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">需要有效分享链接</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          此应用启用了分享 token，请使用完整链接访问。
        </p>
        <div className="mt-6">
          <Link href="/">
            <Button>返回首页</Button>
          </Link>
        </div>
      </div>
    );
  }

  let blocksJson: unknown;
  try {
    blocksJson = JSON.parse(app.blocks);
  } catch {
    blocksJson = null;
  }

  const parsed = parseAppSpec(blocksJson);
  if (!parsed.success) notFound();

  return (
    <SharePageChrome
      appId={app.id}
      title={app.title}
      summary={app.summary}
      data={app.data}
      spec={parsed.data}
    />
  );
}
