import type { AppSpec, Block } from "./parse";

export type BlockDiff = {
  added: string[];
  removed: string[];
  changed: string[];
  unchanged: string[];
};

/** 对比两版应用，供迭代提示与 UI 展示 */
export function diffBlocks(prev: AppSpec, next: AppSpec): BlockDiff {
  const prevMap = new Map(prev.blocks.map((b) => [b.id, b]));
  const nextMap = new Map(next.blocks.map((b) => [b.id, b]));

  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];

  for (const id of nextMap.keys()) {
    if (!prevMap.has(id)) added.push(id);
    else if (JSON.stringify(prevMap.get(id)) !== JSON.stringify(nextMap.get(id))) {
      changed.push(id);
    } else unchanged.push(id);
  }
  for (const id of prevMap.keys()) {
    if (!nextMap.has(id)) removed.push(id);
  }

  return { added, removed, changed, unchanged };
}

/** 生成更稳的迭代 prompt：要求尽量保留未提及的 block，只改意图相关部分 */
export function buildIteratePrompt(options: {
  intent: string;
  data: string;
  current: AppSpec;
}): string {
  const summary = options.current.blocks
    .map((b) => `- ${b.id} (${b.type}) ${"title" in b ? b.title : ""}`)
    .join("\n");

  return [
    "请在现有应用基础上按用户意图修改，并输出完整新的 blocks JSON。",
    "规则：未提及的 block 尽量原样保留（同 id）；只新增/修改/删除与意图相关的部分；可调整 colSpan。",
    "",
    options.data ? `【用户数据】\n${options.data}` : "",
    "",
    `【当前 blocks 清单】\n${summary}`,
    "",
    `当前应用 JSON：\n\`\`\`json\n${JSON.stringify(options.current, null, 2)}\n\`\`\``,
    "",
    `用户意图：${options.intent}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function describeDiff(diff: BlockDiff): string {
  const parts: string[] = [];
  if (diff.added.length) parts.push(`新增 ${diff.added.join(", ")}`);
  if (diff.changed.length) parts.push(`修改 ${diff.changed.join(", ")}`);
  if (diff.removed.length) parts.push(`删除 ${diff.removed.join(", ")}`);
  if (!parts.length) return "无结构变化";
  return parts.join("；");
}

export function reorderBlocks(blocks: Block[], from: number, to: number): Block[] {
  if (
    from < 0 ||
    to < 0 ||
    from >= blocks.length ||
    to >= blocks.length ||
    from === to
  ) {
    return blocks;
  }
  const next = [...blocks];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
