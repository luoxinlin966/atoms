# Atoms Demo 开发规格说明书（喂给 Cursor 的完整上下文）

> 这是唯一需要喂给 AI 编码助手的文件。读完它，直接按文末「执行指令」从零搭建项目，无需再翻其他文档。

---

## 0. 一句话任务

用 Next.js 15 全栈实现一个「**数据 → 应用**」生成器：用户粘贴数据（或点示例），多阶段 Agent（数据分析师→图表设计师→前端工程师）读数据、推理、生成一个**由多种应用块组合的可运行应用页**，在 Sandpack 沙箱里真实运行，支持对话迭代和代码编辑，可保存分享。6-8 小时笔试 Demo，追求「可运行、可体验、可扩展」，不追求生产级完备。

---

## 1. 技术栈（硬约束，不可擅自更换）

- **Next.js 15**（App Router + TypeScript），不用 Pages Router
- **Vercel AI SDK**：`ai` + `@ai-sdk/openai` + `@ai-sdk/react`（流式 `streamText` + `useChat`）
- **Sandpack**：`@codesandbox/sandpack-react`，`template="static"`，echarts 走 CDN
- **ECharts 5**（CDN 引入，不在 Next.js 主包里装 echarts）
- **Prisma + PostgreSQL**（Supabase 免费库），不用其他 ORM
- **shadcn/ui + Tailwind**，浅色主题
- 包管理器 **pnpm**
- 校验用 **zod**

---

## 2. 架构决策（必须遵守，不要自行推翻）

1. **模型只输出结构化 JSON（blocks 数组），绝不输出完整代码。**
   - 代码由 `lib/codegen.ts` 确定性生成（固定模板 + 注入 blocks），保证沙箱里代码必然可运行。
2. **多阶段 Agent pipeline（软编排）**：SYSTEM_PROMPT 内用角色链拆三步，由 `lib/agent-steps.ts` 的可扩展数组定义，流式展示每步思考。**不引入 LangGraph 硬编排**，但留扩展缝。
3. **双视图**：应用渲染视图（`AppRenderer`）+ 代码视图（Sandpack），消费同一份 JSON。
4. **思考过程流式展示**：先流式吐「数据分析摘要 + 图表推荐理由」，最后给 JSON。

---

## 3. 生成物契约（blocks 应用块）

模型最终输出**严格 JSON**：

```json
{
  "title": "应用标题",
  "summary": "数据分析摘要",
  "blocks": [
    { "id": "b1", "type": "stat",    "title": "总销售额", "value": "¥1,234,567", "trend": "+12%" },
    { "id": "b2", "type": "chart",   "chartType": "bar", "title": "月度销售", "option": { "xAxis": {}, "yAxis": {}, "series": [] } },
    { "id": "b3", "type": "table",   "title": "TOP 产品", "columns": ["产品", "销量"], "rows": [["A", 120], ["B", 98]] },
    { "id": "b4", "type": "insight", "title": "关键洞察", "text": "..." }
  ]
}
```

- **block 类型四种（MVP）**：`stat`（统计卡）/ `chart`（图表）/ `table`（表格）/ `insight`（文字洞察）
- `chart` 的 `option` 是标准 echarts option，`chartType` 仅限 bar / line / pie / scatter / area
- block 是开放类型，未来可加 `form`/`map`/`timeline`，架构无需改

### 多阶段 Agent（lib/agent-steps.ts）

```ts
export const AGENT_STEPS = [
  { role: '数据分析师', goal: '读数据，输出字段类型、统计摘要、关键洞察' },
  { role: '图表设计师', goal: '基于洞察，决定用哪些 block（stat/chart/table/insight）组成应用' },
  { role: '前端工程师', goal: '为每个 chart 生成合法 echarts option，输出 blocks JSON' },
];
```

SYSTEM_PROMPT 由 `AGENT_STEPS` 拼装角色链，要求按序输出、每步用标记分隔，前端逐段流式渲染思考过程。

---

## 4. 数据流

```
用户粘贴数据 / 点示例
        │
        ▼
POST /api/chat ──► streamText（多阶段角色链 prompt）
        │
        ├─ 流式输出①【数据分析师】字段类型 + 统计摘要 + 洞察
        ├─ 流式输出②【图表设计师】block 组合与图表推荐理由
        └─ 最终输出③【前端工程师】blocks JSON
                  │
        ┌─────────┴──────────┐
        ▼                    ▼
   AppRenderer           codegen.ts（确定性）
   （真实应用页）    JSON → index.html + app.js
        │                    │
        └─────────┬──────────┘
                  ▼
         Sandpack 预览（可编辑代码 + 实时应用）
                  │
         ┌────────┴─────────┐
         ▼                  ▼
    多轮对话改应用     保存 → /api/apps → Postgres → /s/[id] 分享
```

---

## 5. 目录结构

```
atoms-demo/
├── app/
│   ├── api/
│   │   ├── chat/route.ts        # LLM 多阶段流式生成
│   │   └── apps/route.ts        # 保存/读取（POST/GET）
│   ├── page.tsx                 # 主界面（对话 + 应用渲染 + 沙箱）
│   └── s/[id]/page.tsx          # 分享页
├── components/
│   ├── ChatPanel.tsx            # 输入 + 流式思考过程
│   ├── AppRenderer.tsx          # 应用渲染器（JSON → blocks 页面）
│   ├── CodePreview.tsx          # Sandpack 预览（JSON → 代码）
│   └── DataInput.tsx            # 数据粘贴/示例数据
├── lib/
│   ├── codegen.ts               # JSON → 可运行代码（确定性，核心）
│   ├── agent-steps.ts           # 多阶段角色链定义（可扩展）
│   ├── prompt.ts                # SYSTEM_PROMPT
│   ├── db.ts                    # Prisma client
│   └── parse.ts                 # JSON/CSV 解析 + zod 校验
├── prisma/schema.prisma
└── .env.example
```

---

## 6. MVP 边界

**必做**：
1. 数据输入：粘贴 JSON / CSV / 文字描述 + 内置示例数据集一键填充
2. 生成应用：多阶段 Agent 读数据 → 推理 → 生成 blocks 应用（真实 echarts 交互）
3. 沙箱预览：Sandpack 展示可编辑代码 + 实时应用
4. 对话迭代：多轮对话改应用（换图表类型/加 block/改文案）
5. 保存 + 分享：落库 + `/s/[id]` 短链

**留缝（架构预留，不实现）**：block 类型开放、硬编排多 Agent、版本历史/会话分支、报错自动修复闭环、多数据源连接

**不做**：用户注册登录、复杂数据清洗、拖拽式布局编辑器

---

## 7. 数据模型（Prisma）

```prisma
model App {
  id        String   @id @default(cuid())
  title     String
  summary   String?
  data      String   // 原始输入数据（JSON 字符串）
  blocks    String   // 生成结果（blocks JSON 字符串）
  createdAt DateTime @default(now())
  // 扩展缝：parentId 版本链 / sessionId 会话 / viewCount 统计
}
```

---

## 8. 关键实现要点

### 8.1 代码生成器（lib/codegen.ts，确定性）

固定模板，只注入 `blocks` 数组，生成必然可运行的代码：
- `index.html`：`<script src="https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js">` + grid 布局容器
- `app.js`：`const BLOCKS = [...];` + 按 block 类型渲染（stat 卡片 / `echarts.init` 图表 / table 表格 / insight 文字）

### 8.2 AppRenderer（应用渲染视图）

消费同一份 blocks JSON，用 React 组件渲染真实应用（非沙箱，直接可交互），与 Sandpack 代码视图并列。

### 8.3 Sandpack 集成

```tsx
<Sandpack
  template="static"
  files={{ '/index.html': { code: html }, '/app.js': { code: js } }}
  options={{ editorHeight: 480 }}
/>
```

### 8.4 稳定性兜底（防"生成不稳定"）

- **两阶段输出**：阶段 A 自由文本流式输出思考过程；阶段 B 用 `response_format: { type: 'json_object' }`（或 prompt 强制 ```json 代码块 + 正则提取）输出 blocks JSON，降低截断/污染概率。
- **zod 校验 + 重试**：blocks 用 zod schema 校验，失败自动重试 1 次，仍失败给友好提示 + 提供示例重试。
- **option 容错**：渲染前 sanitize，确保每个 chart option 有基本结构（xAxis/series），缺失字段补默认值。
- **错误边界**：前端 AbortController 处理流中断 + React ErrorBoundary 兜底。

### 8.5 UX 状态机（杜绝"干等"）

`idle → analyzing → done / error` 四态：

| 状态 | 界面 |
|---|---|
| idle | 空态引导 + 2-3 个示例数据卡片（一键填充 + 一键生成） |
| analyzing | 三步角色链逐个点亮（分析师→设计师→工程师），替代 loading |
| done | 默认应用视图，可切代码视图，顶部「保存/分享」按钮 |
| error | 明确错误提示 + 重试按钮 + 示例兜底 |

### 8.6 安全红线（违反即返工）

- **LLM API key 只能在 `/api/chat` 服务端**，绝不返回前端。
- **生成内容只在 Sandpack 沙箱运行**，禁止在主页面 `eval` / `dangerouslySetInnerHTML` 渲染生成内容。
- `/api/chat` 返回的 JSON 用 zod 校验。

---

## 9. 环境变量（.env.example）

```bash
# LLM（OpenAI 兼容）
LLM_API_KEY=sk-xxx
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat
# 数据库（Supabase Postgres 连接串）
DATABASE_URL=postgresql://...
```

---

## 10. 关键库用法要点

### AI SDK（流式生成 JSON）

```ts
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';

const openai = createOpenAI({ apiKey: process.env.LLM_API_KEY, baseURL: process.env.LLM_BASE_URL });
const result = streamText({ model: openai(process.env.LLM_MODEL!), system: SYSTEM_PROMPT, messages });
return result.toDataStreamResponse();
```

> 若安装的是 AI SDK v5，`useChat` 从 `@ai-sdk/react` 导入；以实际安装版本文档为准，不要凭记忆写 API。

### Sandpack（static 模板 + echarts CDN）

```tsx
<Sandpack
  template="static"
  files={{ '/index.html': { code: html }, '/app.js': { code: js } }}
  options={{ editorHeight: 480 }}
/>
```

`index.html` 引入 `<script src="https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js"></script>`。

---

## 11. 代码规范

- 全 TypeScript，严格模式；组件函数式 + hooks
- 复用 shadcn 组件与 Tailwind design token，不手写重复样式
- Git 提交用**中文**，语义化
- 实现顺序：先跑通「粘贴数据 → 生成应用」最小闭环，再补多轮对话改应用和保存分享

---

## 12. 执行指令（直接照做）

请从零初始化并实现，每完成一步向我汇报，不要一次性写全部：

1. `create-next-app`（TS + Tailwind + App Router + ESLint）+ 安装依赖（`ai @ai-sdk/openai @ai-sdk/react @codesandbox/sandpack-react prisma @prisma/client zod`）+ `pnpm dlx shadcn@latest init`
2. 写 `prisma/schema.prisma`（App 模型）+ `.env.example`
3. 实现 `lib/agent-steps.ts`（多阶段角色链）+ `lib/prompt.ts`（SYSTEM_PROMPT，约束输出 blocks JSON 契约）
4. 实现 `app/api/chat/route.ts`（streamText，两阶段输出：思考自由文本 + blocks JSON，zod 校验失败自动重试）
5. 实现 `lib/codegen.ts`（JSON → index.html + app.js 确定性代码，按 block 类型渲染）+ `components/CodePreview.tsx`（Sandpack）
6. 实现 `components/AppRenderer.tsx`（JSON → blocks 页面，四种 block）+ `app/page.tsx` 主界面（四态状态机 idle/analyzing/done/error + 内置示例数据集一键生成）
7. 实现保存（`app/api/apps/route.ts`）+ 分享页（`app/s/[id]/page.tsx`）

> 先跑通「粘贴数据 → 生成应用」最小闭环（步骤 1-6 中选最小可用子集），再回来补多轮对话改应用和保存分享。
