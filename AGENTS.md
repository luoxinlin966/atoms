# AGENTS.md — Cursor 项目上下文

> 本文件是给 Cursor / AI 编码助手读的项目上下文。开始写代码前必须先读完本文件。

## 项目定位（一句话）

一个「数据 → 应用」生成器：用户粘贴数据，多阶段 Agent（分析师→设计师→工程师）读数据 → 推理 → 生成由多种应用块（统计卡/图表/表格/洞察）组合的可运行应用页，在 Sandpack 沙箱里运行，支持对话迭代和代码编辑，可保存分享。这是一个 6-8 小时的全栈笔试 Demo，追求「可运行、可体验、可扩展」，不追求生产级完备。

## 硬约束（技术栈，不可擅自更换）

- **Next.js 15**（App Router + TypeScript），不用 Pages Router
- **Vercel AI SDK**：`ai` + `@ai-sdk/openai` + `@ai-sdk/react`（流式用 `streamText` + `useChat`）
- **Sandpack**：`@codesandbox/sandpack-react`，`template="static"`，echarts 走 CDN
- **ECharts 5**（CDN 引入，不在 Next.js 主包里装 echarts）
- **Prisma + PostgreSQL**（Supabase 免费库），不用其他 ORM
- **shadcn/ui + Tailwind**，浅色主题
- 包管理器 **pnpm**

## 架构决策（必须遵守，不要自行推翻）

1. **模型只输出结构化 JSON（blocks 数组），绝不输出完整代码。**
   - 输出契约：`{ title, summary, blocks: [...] }`
   - block 类型四种：`stat`（统计卡）/ `chart`（图表）/ `table`（表格）/ `insight`（文字洞察）
   - `chart` 的 `option` 是标准 echarts option，`chartType` 仅限 bar / line / pie / scatter / area
   - block 是开放类型，未来可加 `form`/`map`/`timeline`，架构无需改。
2. **多阶段 Agent pipeline（软编排）**：在 SYSTEM_PROMPT 内用角色链拆三步（数据分析师 → 图表设计师 → 前端工程师），由 `lib/agent-steps.ts` 的可扩展数组定义，流式展示每步思考。**不引入 LangGraph 硬编排**，但留好扩展缝。
3. **Skill 流程单元（可扩展）**：`/` 为 Skill 库；`/w/[skillId]` 为工作台。能力以 `lib/skills/` 注册；流式生成经 `runSkill(skillId)`。新增能力 = 新建 skill + `registerSkill` +（可选）工作台适配。当前内置：`generate-report-app`（分析报告）、`compare-dashboard`（双数据对比看板）。数据画像是报告工作台内能力，不是独立 skill。
4. **代码由 `lib/codegen.ts` 确定性生成**（固定 HTML/JS 模板 + 独立 `app.json`），不是模型生成。保证 Sandpack 里代码必然可运行。
5. **报告工作台三视图**：预览 + 数据源 + 代码；数据增删改在数据源，不在报告 form。

## 环境变量（.env.example）

```bash
# LLM（OpenAI 兼容）
LLM_API_KEY=sk-xxx
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat
# 数据库（Supabase Postgres 连接串）
DATABASE_URL=postgresql://...
# 分享链接根域名（不含尾斜杠；不填则用当前页面 origin）
NEXT_PUBLIC_SHARE_BASE_URL=https://2aae8b04.r27.cpolar.top/
```

## 安全红线（违反即返工）

- **LLM API key 只能在 `/api/chat` 服务端**，绝不返回给前端。
- **生成的内容只在 Sandpack 沙箱内运行**，禁止在主页面 `eval` / `dangerouslySetInnerHTML` 渲染生成内容。
- `/api/chat` 返回的 JSON 用 **zod** 校验后再消费。

## 代码规范

- 全 TypeScript，严格模式；组件函数式 + hooks。
- 复用 shadcn 组件与 Tailwind design token，不手写重复样式。
- Git 提交用**中文**，语义化（如「feat: 完成应用渲染器」）。
- 关键实现参考 `README.md` 第六节「关键实现要点」。

## 关键库用法要点（写码前先看）

### AI SDK（流式生成 JSON）
```ts
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';

const openai = createOpenAI({ apiKey: process.env.LLM_API_KEY, baseURL: process.env.LLM_BASE_URL });
const result = streamText({ model: openai(process.env.LLM_MODEL!), system: SYSTEM_PROMPT, messages });
return result.toDataStreamResponse();
```
> 若安装的是 AI SDK v5，注意 `useChat` 从 `@ai-sdk/react` 导入；以实际安装版本文档为准，不要凭记忆写 API。

### Sandpack（static 模板 + echarts CDN）
```tsx
<Sandpack
  template="static"
  files={{ '/index.html': { code: html }, '/app.js': { code: js } }}
  options={{ editorHeight: 480 }}
/>
```
`index.html` 引入 `<script src="https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js"></script>`。

### Prisma
```prisma
model App {
  id        String   @id @default(cuid())
  title     String
  summary   String?
  data      String
  blocks    String
  createdAt DateTime @default(now())
  // 扩展缝：parentId 版本链 / sessionId 会话 / viewCount 统计
}
```

### 多阶段 Agent（lib/agent-steps.ts）
```ts
export const AGENT_STEPS = [
  { role: '数据分析师', goal: '读数据，输出字段类型、统计摘要、关键洞察' },
  { role: '图表设计师', goal: '基于洞察，决定用哪些 block 组成应用' },
  { role: '前端工程师', goal: '为每个 chart 生成合法 echarts option，输出 blocks JSON' },
];
```
SYSTEM_PROMPT 由 `AGENT_STEPS` 拼装角色链，要求按序输出、每步用标记分隔，前端逐段流式渲染思考过程。

## 起步提示词（用户在 Cursor 里第一段贴给 AI）

> 请先读完 AGENTS.md 和 README.md。现在按顺序初始化并实现，每完成一步向我汇报，不要一次性写全部：
> 1. `create-next-app`（TS + Tailwind + App Router + ESLint）+ 安装依赖（ai @ai-sdk/openai @ai-sdk/react @codesandbox/sandpack-react prisma @prisma/client zod）+ `pnpm dlx shadcn@latest init`
> 2. 写 `prisma/schema.prisma`（App 模型）+ `.env.example`
> 3. 实现 `lib/agent-steps.ts`（多阶段角色链）+ `lib/prompt.ts`（SYSTEM_PROMPT，约束输出 blocks JSON 契约）
> 4. 实现 `app/api/chat/route.ts`（streamText，两阶段输出：思考自由文本 + blocks JSON，zod 校验失败自动重试）
> 5. 实现 `lib/codegen.ts`（JSON → index.html + app.js 确定性代码，按 block 类型渲染）+ `components/CodePreview.tsx`（Sandpack）
> 6. 实现 `components/AppRenderer.tsx`（JSON → blocks 页面，四种 block）+ `app/page.tsx` 主界面（四态状态机 idle/analyzing/done/error + 内置示例数据集一键生成）
> 7. 实现保存（`app/api/apps/route.ts`）+ 分享页（`app/s/[id]/page.tsx`）
> 先跑通「粘贴数据 → 生成应用」最小闭环，再回来补多轮对话改应用。
