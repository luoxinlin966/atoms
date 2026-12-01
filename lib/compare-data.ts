/** 对比看板：两份数据打包进单一 session data 字符串 */

export const COMPARE_BASELINE_MARK = "===BASELINE===";
export const COMPARE_COMPARE_MARK = "===COMPARE===";

export function packCompareData(baseline: string, compare: string): string {
  return [
    COMPARE_BASELINE_MARK,
    baseline.trim(),
    COMPARE_COMPARE_MARK,
    compare.trim(),
  ].join("\n");
}

export function unpackCompareData(
  packed: string,
): { baseline: string; compare: string } | null {
  const text = packed.trim();
  if (!text.includes(COMPARE_BASELINE_MARK) || !text.includes(COMPARE_COMPARE_MARK)) {
    return null;
  }
  const afterBase = text.split(COMPARE_BASELINE_MARK)[1] ?? "";
  const parts = afterBase.split(COMPARE_COMPARE_MARK);
  if (parts.length < 2) return null;
  return {
    baseline: parts[0].trim(),
    compare: parts.slice(1).join(COMPARE_COMPARE_MARK).trim(),
  };
}

export function isComparePacked(data: string): boolean {
  return unpackCompareData(data) !== null;
}

/** 示例：本月 vs 上月销售（结构对齐，便于算差异） */
export const COMPARE_EXAMPLE = {
  id: "sales-mom",
  title: "销售环比",
  description: "本月 vs 上月：品类与 TOP 商品",
  baseline: JSON.stringify(
    {
      label: "本月",
      months: ["本月"],
      revenue: 189000,
      categories: [
        { name: "电子", sales: 82000 },
        { name: "服饰", sales: 51000 },
        { name: "家居", sales: 32000 },
        { name: "美妆", sales: 24000 },
      ],
      topProducts: [
        { product: "无线耳机", units: 980 },
        { product: "智能手表", units: 720 },
        { product: "护肤套装", units: 540 },
      ],
    },
    null,
    2,
  ),
  compare: JSON.stringify(
    {
      label: "上月",
      months: ["上月"],
      revenue: 172000,
      categories: [
        { name: "电子", sales: 74000 },
        { name: "服饰", sales: 48000 },
        { name: "家居", sales: 29000 },
        { name: "美妆", sales: 21000 },
      ],
      topProducts: [
        { product: "无线耳机", units: 860 },
        { product: "智能手表", units: 690 },
        { product: "护肤套装", units: 510 },
      ],
    },
    null,
    2,
  ),
};
