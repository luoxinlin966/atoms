import type { AppSpec } from "./parse";

/** 冷启动「可操作报告」演示：联动筛选 / 表格探查 */
export const SHOWCASE_SPEC: AppSpec = {
  title: "电商经营周报（可操作报告）",
  summary:
    "点品类/图表/城市可联动筛选；表格支持搜索排序分页与行详情（数据增删改请用「数据源」）",
  blocks: [
    {
      id: "s1",
      type: "stat",
      title: "本周 GMV",
      value: "¥1,286,400",
      trend: "+18% WoW",
      filterValue: "电子",
      colSpan: 3,
    },
    {
      id: "s2",
      type: "sparkline",
      title: "日活趋势",
      value: "96,200",
      trend: "+7.4%",
      data: [72, 75, 78, 81, 79, 88, 96],
      colSpan: 3,
    },
    {
      id: "s3",
      type: "stat",
      title: "服饰贡献",
      value: "¥280,000",
      trend: "+5.2%",
      filterValue: "服饰",
      colSpan: 3,
    },
    {
      id: "s4",
      type: "stat",
      title: "美妆贡献",
      value: "¥160,000",
      trend: "+9.1%",
      filterValue: "美妆",
      colSpan: 3,
    },
    {
      id: "f1",
      type: "filter",
      title: "品类筛选",
      field: "品类",
      options: ["电子", "服饰", "家居", "美妆"],
      colSpan: 4,
    },
    {
      id: "c1",
      type: "chart",
      chartType: "bar",
      title: "品类销售",
      colSpan: 8,
      option: {
        tooltip: { trigger: "axis" },
        xAxis: { type: "category", data: ["电子", "服饰", "家居", "美妆"] },
        yAxis: { type: "value" },
        series: [{ type: "bar", data: [420, 280, 190, 160] }],
      },
    },
    {
      id: "t1",
      type: "table",
      title: "TOP 产品",
      colSpan: 6,
      searchable: true,
      pageSize: 5,
      columns: ["产品", "品类", "销量"],
      rows: [
        ["无线耳机", "电子", 3200],
        ["智能手表", "电子", 2100],
        ["护肤套装", "美妆", 1800],
        ["亚麻衬衫", "服饰", 1500],
        ["收纳柜", "家居", 980],
        ["蓝牙音箱", "电子", 860],
        ["面膜礼盒", "美妆", 720],
        ["针织开衫", "服饰", 640],
      ],
    },
    {
      id: "m1",
      type: "map",
      title: "城市贡献",
      colSpan: 6,
      points: [
        { name: "上海", value: 320, lat: 31.2, lng: 121.5 },
        { name: "杭州", value: 260, lat: 30.3, lng: 120.2 },
        { name: "成都", value: 210, lat: 30.6, lng: 104.1 },
        { name: "西安", value: 140, lat: 34.3, lng: 108.9 },
      ],
    },
    {
      id: "i1",
      type: "insight",
      title: "关键洞察",
      colSpan: 12,
      text: "演示路径：① 点「电子」筛选或柱状图柱子 → 表格/图表联动；② 点城市条 → 按城市关键词过滤；③ 表格点行看详情、搜/排序/翻页。数据增删改请切换到「数据源」。",
    },
  ],
};

export const SHOWCASE_DATA = JSON.stringify(
  {
    week: "2026-W48",
    gmv: 1286400,
    dau: [72000, 75000, 78000, 81000, 79000, 88000, 96200],
    categories: [
      { name: "电子", sales: 420000 },
      { name: "服饰", sales: 280000 },
      { name: "家居", sales: 190000 },
      { name: "美妆", sales: 160000 },
    ],
  },
  null,
  2,
);
