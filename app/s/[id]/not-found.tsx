import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ShareNotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">应用不存在</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        链接可能已失效，或尚未保存到数据库。
      </p>
      <div className="mt-6">
        <Link href="/">
          <Button>返回首页</Button>
        </Link>
      </div>
    </div>
  );
}
