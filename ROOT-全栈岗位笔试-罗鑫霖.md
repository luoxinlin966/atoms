# ROOT 全栈岗位笔试——罗鑫霖

> Atoms：「数据 → 应用」生成器  
> 提交时间：2026-12-01

---

## 1. 产品一句话

用户粘贴 / 上传 / 拉取数据后，多阶段 Agent（分析师 → 设计师 → 工程师）产出结构化 blocks JSON，确定性 codegen 生成可运行应用页，在 Sandpack 沙箱真实预览；支持对话迭代、自动修复、版本、分享与双数据对比看板。

---

## 2. 实现思路与关键取舍

### 2.1 核心架构

| 决策 | 做法 | 为什么 |
|------|------|--------|
| 模型只出 JSON，不出完整代码 | 契约 `{ title, summary, blocks[] }`，`lib/codegen.ts` 确定性生成 HTML/JS | 保证沙箱「必然可运行」；把不可控生成面收敛到结构化数据 |
| 多 Agent 硬编排 | `lib/agent-pipeline.ts` 三次真实 LLM 调用 + `data-step` 流式点亮 | 比单 prompt 软角色链更可观测、可插修复；仍用可扩展 `AGENT_STEPS`，不引入 LangGraph |
| Skill 化扩展 | `/` Skill 库 + `/w/[skillId]` 工作台；`registerSkill` 注册 | 主流程与衍生能力解耦；新增能力 ≈ 新 skill，不必改主状态机 |
| 双消费同一份 JSON | `AppRenderer`（应用视图）+ Sandpack（代码视图） | 对齐 Atoms「生成物可视化 + 可编辑」体验 |
| 质量闸门 + 自动修复 | zod / 空 series 等校验失败 → `/api/repair` 喂回模型 | Demo 可用稳定性优先于「一次生成完美」 |

### 2.2 技术选型

- **Next.js 15 App Router + TS**：全栈一体，API 与 UI 同仓
- **Vercel AI SDK v5**（`streamText` + `useChat`）：流式思考与自定义 data part
- **Sandpack static + ECharts CDN**：生成物隔离运行，主站禁止 `eval` / `dangerouslySetInnerHTML`
- **Prisma + MySQL**：本地可复现；模型含 `Session` / `App`（`parentId` 版本链、`shareToken`）
- **shadcn/ui + Tailwind**：浅色、可快速拼交互

### 2.3 刻意不做 / 降级的部分

- 不做完整账号体系（浏览器指纹 + `shareToken` 轻鉴权即可）
- 不追求生产级多租户、权限、计费

---

## 3. 当前完成程度

### 3.1 已完成（可演示）

**主流程**

- [x] 粘贴数据 / CSV·JSON 上传 / 公开 URL 拉取
- [x] 内置示例 + 炫技冷启动（不调模型打开完整应用）
- [x] 多阶段 Agent 流式输出（角色徽章精确点亮）
- [x] blocks 应用渲染：`stat` / `chart` / `table` / `insight`，并扩展 `form` / `filter` / `sparkline` / `map`
- [x] Sandpack 预览与代码编辑
- [x] 多轮对话迭代（Diff：保留未改 block + 前端 diff 摘要）
- [x] 数据源视图增删改（报告工作台三视图：预览 / 数据源 / 代码）

**延展能力**

- [x] Skill：`generate-report-app`（分析报告）+ `compare-dashboard`（双数据对比看板）
- [x] 报错自动修复闭环（校验失败 / ErrorBoundary 一键修复）
- [x] 布局编辑（拖拽排序 + colSpan）
- [x] 版本历史（`parentId` 链，v1/v2…）
- [x] 保存 / 分享 / Fork 再生成
- [x] 导出 ZIP（`index.html` + `app.js` + `app.json`）
- [x] 离线评测集（`pnpm eval`）
- [x] 数据画像（字段类型、空值率、样本）

**工程与安全**

- [x] LLM Key 仅服务端 `/api/chat`
- [x] 生成内容只在 Sandpack 运行
- [x] API 返回 JSON 经 zod 校验

### 3.2 未完成 / 已知缺口

- [ ] 正式生产部署（当前以本地 + cpolar 隧道演示为主；GitHub public 仓库需补齐 push）
- [ ] 用户登录与协作编辑
- [ ] 更完整的图表类型与地图数据源
- [ ] CI（lint / eval / e2e）与监控告警
- [ ] 长数据的更强压缩与分段策略（已有 `compact-data`，仍可加强）

---

## 4. 若继续投入：扩展优先级

| 优先级 | 方向 | 理由 |
|--------|------|------|
| P0 | 稳定公网部署（Vercel + 托管 DB）+ public GitHub | 评测可复现是交付底线 |
| P0 | 评测集扩样 + 修复成功率看板 | 证明 Agent 闭环质量，而非单次 demo |
| P1 | 新 Skill：`form → 写回数据`、时间线 / 漏斗等 block | 验证 Skill 注册缝真实可扩 |
| P1 | LLM 根据用户描述自动识别并选用 Skill | 去掉手动选 Skill；路由层读注册表 `id/goal/input`，意图分类后 `runSkill` |
| P1 | 建立收费机制 + 支持自定义接入任意 LLM（用户自配） | 按用量/套餐计费；OpenAI 兼容 endpoint + Key/Model 由用户配置，不锁单一供应商 |
| P1 | 会话级「应用状态」持久化与分享态一致性 | 多轮迭代体验更接近产品 |
| P2 | 可选接入 LangGraph / 工具调用做硬编排 A/B | 在现有 pipeline 旁路对比，不推翻主路径 |
| P2 | 鉴权升级（可选登录）与分享权限策略 | 从 Demo 走向可用产品 |

---

## 5. 本地运行

```bash
cp .env.example .env   # 配置 LLM_* 与 DATABASE_URL
pnpm install
pnpm db:push
pnpm dev               # http://localhost:3000
pnpm eval              # 离线评测（不调 LLM）
```

环境变量见 `.env.example`（`LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` / `DATABASE_URL` / `NEXT_PUBLIC_SHARE_BASE_URL`）。

---

## 6.【笔试结果回收】（必填）

| 项 | 内容 |
|----|------|
| **可测试在线链接** | [https://2aae8b04.r27.cpolar.top/](https://2aae8b04.r27.cpolar.top/)（cpolar 隧道；若失效请以最新部署地址为准） |
| **GitHub 源代码（public）** | [https://github.com/luoxinlin966/atoms](https://github.com/luoxinlin966/atoms) |
| **本说明文档** | 本文件 / 或文档站副本链接 |
| **（可选）AI 工具账单** | Cursor 订阅：`$40/月`；DeepSeek 即买即用（用量见下图） |

**AI 工具用量（TokenTracker）**

<img src="ai-usage.png" alt="AI 工具用量截图" width="900" />

### 可测试数据集 URL（真实公开接口 / 开放数据，非 mock）

工作台左侧选「URL 拉取」，粘贴下方任一地址即可。以下均已实测可访问。

| 用途 | URL |
|------|-----|
| USGS·近一日 M2.5+ 地震 GeoJSON | [https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson) |
| USGS·近一月显著地震 GeoJSON | [https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson) |
| Open-Meteo·北京近 7 日天气 JSON | [https://api.open-meteo.com/v1/forecast?latitude=39.9&longitude=116.4&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=7&forecast_days=1&timezone=Asia%2FShanghai](https://api.open-meteo.com/v1/forecast?latitude=39.9&longitude=116.4&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=7&forecast_days=1&timezone=Asia%2FShanghai) |
| Open-Meteo·上海近 7 日天气 JSON | [https://api.open-meteo.com/v1/forecast?latitude=31.23&longitude=121.47&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=7&forecast_days=1&timezone=Asia%2FShanghai](https://api.open-meteo.com/v1/forecast?latitude=31.23&longitude=121.47&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=7&forecast_days=1&timezone=Asia%2FShanghai) |
| ECB·美元兑主要货币汇率 JSON（Frankfurter） | [https://api.frankfurter.app/latest?from=USD&to=CNY,EUR,JPY,GBP](https://api.frankfurter.app/latest?from=USD&to=CNY,EUR,JPY,GBP) |
| World Bank·中国 GDP（按年）JSON | [https://api.worldbank.org/v2/country/CN/indicator/NY.GDP.MKTP.CD?format=json&per_page=60](https://api.worldbank.org/v2/country/CN/indicator/NY.GDP.MKTP.CD?format=json&per_page=60) |
| World Bank·美国 GDP（按年）JSON | [https://api.worldbank.org/v2/country/US/indicator/NY.GDP.MKTP.CD?format=json&per_page=60](https://api.worldbank.org/v2/country/US/indicator/NY.GDP.MKTP.CD?format=json&per_page=60) |
| Gapminder·各国人均寿命/GDP CSV | [https://raw.githubusercontent.com/plotly/datasets/master/gapminderDataFiveYear.csv](https://raw.githubusercontent.com/plotly/datasets/master/gapminderDataFiveYear.csv) |
| disease.sh·各国 COVID 汇总 JSON | [https://disease.sh/v3/covid-19/countries](https://disease.sh/v3/covid-19/countries) |

对比看板建议：北京 vs 上海 Open-Meteo；或中国 vs 美国 World Bank GDP。

### 建议体验路径（5 分钟）

1. 打开首页 → Skill 库选「分析报告」或直接进工作台  
2. 点内置示例一键生成 → 观察三阶段 Agent 流式思考  
3. 或用「URL 拉取」粘贴上方真实数据 URL（如 USGS / Open-Meteo / World Bank）  
4. 切换「预览 / 数据源 / 代码」；在数据源改一行再迭代  
5. 保存 → 打开分享页 → Fork 再生成  
6. （加分）对比看板：北京 vs 上海天气，或中美 GDP  

---

## 7. 自评对照评估维度

| 维度 | 自评要点 |
|------|----------|
| **完成度** | 主流程闭环 + 多项延展（修复 / 版本 / 对比 Skill / 导出）均可交互 |
| **工程思维** | JSON 契约 + 确定性 codegen；Skill 注册缝；校验→修复闭环 |
| **用户体验** | 工作台三视图、流式角色步骤、冷启动示例、分享 Fork |
| **创新性** | Skill 化能力库；硬编排可观测 pipeline；blocks 开放类型 |
| **可交付性** | README / AGENTS / 本回收文档；`pnpm eval`；需补稳定公网与 public 仓 |

---

**检查清单（提交前请自行勾掉）**

- [ ] 在线链接可打开且无需注册即可完整体验主流程  
- [ ] GitHub 仓库为 **public**，可 clone 按 README 跑通  
- [ ] 本笔试文档已创建副本并填好姓名 / 链接  
- [ ] 将本文档链接发给对接 HR  
