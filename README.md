# Atoms Demo — 数据 → 应用

Next.js 15 全栈 Demo：粘贴数据 → 硬编排多 Agent → blocks 应用（App 视图 + Sandpack），支持迭代、修复、版本、分享。

## 快速开始

```bash
cp .env.example .env   # 填 LLM_* 与 DATABASE_URL（MySQL）
pnpm install
pnpm db:push
pnpm dev
```

离线评测（不调 LLM）：

```bash
pnpm eval
```

## 能力清单

1. **报错自动修复闭环**：zod/质量闸门失败 → `/api/repair` 喂回模型；渲染 ErrorBoundary 可一键修复  
2. **硬编排多 Agent**：分析师 → 设计师 → 工程师，三次真实 LLM 调用  
3. **扩展 block**：stat / chart / table / insight / form / filter / sparkline / map  
4. **版本历史**：`parentId` 链，保存后可切换 v1/v2…  
5. **布局编辑**：拖拽排序 + colSpan（3/4/6/8/12）  
6. **流式 data-step**：角色徽章精确点亮  
7. **炫技示例**：冷启动一键打开完整应用（不调模型）  
8. **导出 ZIP**：index.html + app.js + app.json  
9. **Diff 迭代**：保留未改 block 的提示 + 前端 diff 摘要  
10. **多数据源**：粘贴 / CSV·JSON 上传 / 公开 URL 拉取  
11. **数据画像**：字段类型、空值率、样本  
12. **图表质量闸门**：空 series 等阻断并进入修复  
13. **分享 Fork**：只读分享页 +「Fork 再生成」  
14. **评测集**：`eval/fixtures.json` + `pnpm eval`  
15. **轻量鉴权**：`shareToken`，完整链接 ` /s/[id]?token=... `

## 技术栈

Next.js 15 · Vercel AI SDK · Sandpack · Prisma(MySQL) · shadcn/ui · zod · ECharts CDN
