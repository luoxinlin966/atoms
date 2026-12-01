export type ExampleDataset = {
  id: string;
  title: string;
  description: string;
  data: string;
};

export const EXAMPLE_DATASETS: ExampleDataset[] = [
  {
    id: "sales",
    title: "月度销售",
    description: "电商月度销售额与品类分布",
    data: JSON.stringify(
      {
        months: ["1月", "2月", "3月", "4月", "5月", "6月"],
        revenue: [120000, 135000, 98000, 156000, 172000, 189000],
        categories: [
          { name: "电子", sales: 420000 },
          { name: "服饰", sales: 280000 },
          { name: "家居", sales: 190000 },
          { name: "美妆", sales: 160000 },
        ],
        topProducts: [
          { product: "无线耳机", units: 3200 },
          { product: "智能手表", units: 2100 },
          { product: "护肤套装", units: 1800 },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: "users",
    title: "用户增长",
    description: "CSV：新增用户与留存",
    data: `week,new_users,retained,churn_rate
W1,1200,840,0.12
W2,1350,945,0.11
W3,1100,770,0.14
W4,1600,1200,0.09
W5,1750,1365,0.08
W6,1900,1520,0.07`,
  },
  {
    id: "ops",
    title: "运营文字描述",
    description: "自然语言描述运营指标",
    data: `我们是一家本地生活 App。最近 30 天日活从 8.2 万涨到 9.6 万；
付费转化率 3.2%，客单价约 ¥68；
城市表现：上海、杭州、成都最好，西安与长沙增速最快；
主要问题是晚高峰推送打开率偏低（约 4%），希望生成一个运营看板应用。`,
  },
];
