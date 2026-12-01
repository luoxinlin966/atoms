import { getEditableTable, profileUserData } from "./profile-data";
import { packCompareData, unpackCompareData } from "./compare-data";

const DROP_KEYS = new Set([
  "images",
  "thumbnail",
  "image",
  "reviews",
  "meta",
  "dimensions",
  "description",
  "shippingInformation",
  "warrantyInformation",
  "returnPolicy",
  "reviews",
  "qrCode",
  "barcode",
]);

function slimRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (DROP_KEYS.has(k)) continue;
    if (Array.isArray(v) && v.length && typeof v[0] === "object") continue;
    if (v && typeof v === "object" && !Array.isArray(v)) continue;
    out[k] = v;
  }
  return out;
}

/**
 * 压缩用户数据再喂给 LLM：尽量保留全部行，去掉冗长嵌套字段。
 * 避免 slice(0, 5k) 只截到前几条商品。
 */
export function compactUserDataForLlm(
  raw: string,
  maxChars = 24000,
): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const compareParts = unpackCompareData(trimmed);
  if (compareParts) {
    const budget = Math.max(4000, Math.floor((maxChars - 80) / 2));
    return packCompareData(
      compactUserDataForLlm(compareParts.baseline, budget),
      compactUserDataForLlm(compareParts.compare, budget),
    );
  }

  const profile = profileUserData(trimmed);
  const table = getEditableTable(trimmed);

  if (table && table.rows.length) {
    const slim = table.rows.map(slimRow);
    const header = [
      `【数据摘要】共 ${slim.length} 行表格数据` +
        (typeof table.profile.rowsKey === "string"
          ? `（字段 ${table.profile.rowsKey}）`
          : table.profile.rowsKey === "root"
            ? "（根数组）"
            : "（CSV）"),
      `字段：${table.profile.fields.map((f) => `${f.name}:${f.kind}`).join(", ")}`,
      `重要：必须基于全部 ${slim.length} 行做统计与图表，禁止只取前几条或单一品类抽样。`,
      "",
      "【表格行 JSON】",
    ].join("\n");

    let body = JSON.stringify(slim);
    if (header.length + body.length + 1 <= maxChars) {
      return `${header}\n${body}`;
    }

    // 仍超长：按行截断但保留头尾，并标明省略
    const keep = Math.max(8, Math.floor(slim.length * 0.7));
    const head = slim.slice(0, keep);
    const note = `\n…已省略 ${slim.length - keep} 行（共 ${slim.length} 行，请按全量行数写「商品总数」等指标，勿写成 ${keep}）`;
    body = JSON.stringify(head);
    while (header.length + body.length + note.length > maxChars && head.length > 5) {
      head.pop();
      body = JSON.stringify(head);
    }
    return `${header}\n${body}${note}`;
  }

  if (trimmed.length <= maxChars) {
    const note =
      profile.rowCount != null
        ? `【提示】数据约 ${profile.rowCount} 条，请用全量统计。\n\n`
        : "";
    return note + trimmed;
  }

  return (
    `【提示】原文过长已截断；画像：${profile.notes.join("；") || profile.format}。` +
    `请尽量按全量理解，勿只根据片段臆造行数。\n\n` +
    trimmed.slice(0, maxChars)
  );
}
