# Atoms — 数据 → 应用

把表格 / JSON / CSV（粘贴、上传或公开 URL）交给多阶段 Agent，产出结构化 `blocks` JSON，再由确定性 codegen 生成可运行应用页；在 Sandpack 沙箱预览与编辑，支持对话迭代、自动修复、版本、分享与双数据对比。

## 1. 快速开始

```bash
cp .env.example .env   # 配置 LLM_* 与 DATABASE_URL（MySQL）
pnpm install
pnpm db:push
pnpm dev               # http://localhost:3000
```

离线评测（不调 LLM）：

```bash
pnpm eval
```

### 环境变量

| 变量 | 说明 |
|------|------|
| `LLM_API_KEY` | OpenAI 兼容 API Key（仅服务端） |
| `LLM_BASE_URL` | API Base URL，如 `https://api.deepseek.com` |
| `LLM_MODEL` | 模型名，如 `deepseek-chat` |
| `DATABASE_URL` | MySQL 连接串，`mysql://USER:PASSWORD@HOST:PORT/DB` |
| `NEXT_PUBLIC_SHARE_BASE_URL` | 分享链接根域名（无尾斜杠）；不填则用当前页面 origin |

## 2. 产品与路由

| 路径 | 作用 |
|------|------|
| `/` | Skill 库入口 |
| `/w/[skillId]` | Skill 工作台（预览 / 数据源 / 代码） |
| `/s/[id]` | 只读分享页（可选 `?token=`） |

内置 Skill：

- `generate-report-app`：分析报告
- `compare-dashboard`：双数据对比看板

## 3. 能力清单

1. **报错自动修复闭环**：zod / 质量闸门失败 → `/api/repair` 喂回模型；渲染 `ErrorBoundary` 可一键修复  
2. **硬编排多 Agent**：分析师 → 设计师 → 工程师，三次真实 LLM 调用，`data-step` 流式点亮角色徽章  
3. **扩展 block**：`stat` / `chart` / `table` / `insight` / `form` / `filter` / `sparkline` / `map`  
4. **版本历史**：`parentId` 链，保存后可切换 v1 / v2…  
5. **布局编辑**：拖拽排序 + `colSpan`（3 / 4 / 6 / 8 / 12）  
6. **冷启动示例**：内置数据集一键打开完整应用（可不调模型）  
7. **导出 ZIP**：`index.html` + `app.js` + `app.json`  
8. **Diff 迭代**：保留未改 block 的提示 + 前端 diff 摘要  
9. **多数据源**：粘贴 / CSV·JSON 上传 / 公开 URL 拉取  
10. **数据画像**：字段类型、空值率、样本  
11. **图表质量闸门**：空 series 等阻断并进入修复  
12. **分享 Fork**：只读分享页 +「Fork 再生成」  
13. **评测集**：`eval/fixtures.json` + `pnpm eval`  
14. **轻量鉴权**：`shareToken`，完整链接 `/s/[id]?token=...`

## 4. 架构决策

| 决策 | 做法 |
|------|------|
| 模型只出 JSON | 契约 `{ title, summary, blocks[] }`，绝不输出完整页面代码 |
| 确定性 codegen | `lib/codegen.ts` 固定模板 + 注入 blocks，保证 Sandpack 可运行 |
| 多 Agent pipeline | `lib/agent-pipeline.ts` + `lib/agent-steps.ts` 可扩展角色链 |
| Skill 注册 | `lib/skills/`：`registerSkill` + `runSkill(skillId)` |
| 双消费同一份 JSON | `AppRenderer`（应用视图）+ Sandpack（代码视图） |
| 安全红线 | LLM Key 仅 `/api/chat`；生成物只在沙箱跑；API JSON 经 zod 校验 |

## 5. 技术栈

Next.js 15（App Router + TS）· Vercel AI SDK · Sandpack（static）· ECharts 5 CDN · Prisma + MySQL · shadcn/ui + Tailwind · zod · pnpm

## 6. 关键实现要点

### Agent 与流式

- 入口：`app/api/chat/route.ts`，按 skill 走 `runSkill`
- 三阶段真实调用：`lib/agent-pipeline.ts`；SYSTEM 约束见 `lib/prompt.ts`
- 前端用 `@ai-sdk/react` 的 `useChat` 消费流式文本与自定义 `data-step`

### blocks → 可运行页

- 校验：`lib/validate-app.ts`（zod + 图表质量闸门）
- 生成：`lib/codegen.ts` → `index.html` / `app.js` / `app.json`
- 预览：`components/CodePreview.tsx`（Sandpack `template="static"`，ECharts 走 CDN）
- 应用视图：`components/AppRenderer.tsx` 按 block 类型渲染

### 数据与工作台

- 解析 / 压缩：`lib/parse.ts`、`lib/compact-data.ts`
- 画像：`lib/profile-data.ts` + `components/DataProfilePanel.tsx`
- 报告工作台三视图：预览 · 数据源 · 代码；行级增删改在数据源，不在报告 form

### 持久化与分享

- Prisma：`Session` / `App`（`parentId` 版本链、`shareToken`）
- API：`/api/apps`、`/api/sessions`、`/api/repair`、`/api/fetch-data`
- 分享根域名：`NEXT_PUBLIC_SHARE_BASE_URL`（见 `lib/share-base.ts`）

### 常用脚本

| 命令 | 作用 |
|------|------|
| `pnpm dev` | 开发（Turbopack） |
| `pnpm build` / `pnpm start` | 构建与生产启动 |
| `pnpm db:push` | 同步 Prisma schema |
| `pnpm eval` | 离线评测 |
| `pnpm lint` | ESLint |

更细的 Agent / Skill 约定见仓库根目录 `AGENTS.md`。
