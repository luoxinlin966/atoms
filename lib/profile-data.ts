import { tryParseCsvPreview } from "./parse";

export type FieldProfile = {
  name: string;
  kind: "number" | "string" | "boolean" | "null" | "mixed" | "unknown";
  nullRate: number;
  samples: string[];
  min?: number;
  max?: number;
  mean?: number;
};

export type DataProfile = {
  format: "json" | "csv" | "text";
  rowCount?: number;
  fields: FieldProfile[];
  notes: string[];
  /**
   * 可追加行的表位置：
   * - "root"：根节点是对象数组
   * - string：对象上某个字段是对象数组
   * - null：CSV 表格
   * - undefined：不可追加
   */
  rowsKey?: "root" | string | null;
};

function kindOf(v: unknown): FieldProfile["kind"] {
  if (v == null) return "null";
  if (typeof v === "number" && !Number.isNaN(v)) return "number";
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "string") {
    const n = Number(v);
    if (v.trim() !== "" && !Number.isNaN(n)) return "number";
    return "string";
  }
  return "unknown";
}

function profileRows(
  rows: Record<string, unknown>[],
): FieldProfile[] {
  if (!rows.length) return [];
  const keys = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );

  return keys.map((name) => {
    const values = rows.map((r) => r[name]);
    const kinds = new Set(values.map(kindOf));
    kinds.delete("null");
    const kind =
      kinds.size === 0
        ? "null"
        : kinds.size === 1
          ? ([...kinds][0] as FieldProfile["kind"])
          : "mixed";
    const nullRate =
      values.filter((v) => v == null || v === "").length / values.length;
    const nums = values
      .map((v) => (typeof v === "number" ? v : Number(v)))
      .filter((n) => !Number.isNaN(n));
    const samples = values
      .filter((v) => v != null && v !== "")
      .slice(0, 3)
      .map(String);

    return {
      name,
      kind,
      nullRate: Math.round(nullRate * 1000) / 1000,
      samples,
      min: nums.length ? Math.min(...nums) : undefined,
      max: nums.length ? Math.max(...nums) : undefined,
      mean: nums.length
        ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) /
          100
        : undefined,
    };
  });
}

/** 生成前数据画像：字段类型 / 空值 / 分布摘要 */
export function profileUserData(raw: string): DataProfile {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { format: "text", fields: [], notes: ["空数据"] };
  }

  try {
    const json = JSON.parse(trimmed);
    if (Array.isArray(json)) {
      const rows = json.filter((x) => x && typeof x === "object") as Record<
        string,
        unknown
      >[];
      return {
        format: "json",
        rowCount: rows.length,
        fields: profileRows(rows),
        rowsKey: "root",
        notes: rows.length
          ? [`JSON 数组，${rows.length} 行`]
          : ["JSON 数组但无对象行"],
      };
    }
    if (json && typeof json === "object") {
      const obj = json as Record<string, unknown>;
      // 找第一个对象数组字段
      for (const [k, v] of Object.entries(obj)) {
        if (Array.isArray(v) && v[0] && typeof v[0] === "object") {
          const rows = v as Record<string, unknown>[];
          return {
            format: "json",
            rowCount: rows.length,
            fields: profileRows(rows),
            rowsKey: k,
            notes: [`对象字段「${k}」含 ${rows.length} 行`],
          };
        }
      }
      return {
        format: "json",
        fields: Object.keys(obj).map((name) => ({
          name,
          kind: kindOf(obj[name]),
          nullRate: obj[name] == null ? 1 : 0,
          samples: obj[name] == null ? [] : [String(obj[name]).slice(0, 40)],
        })),
        notes: ["JSON 对象（非表格行）"],
      };
    }
  } catch {
    /* not json */
  }

  const csv = tryParseCsvPreview(trimmed);
  if (csv) {
    const rows = csv.rows.map((row) => {
      const obj: Record<string, unknown> = {};
      csv.headers.forEach((h, i) => {
        obj[h] = row[i] ?? "";
      });
      return obj;
    });
    return {
      format: "csv",
      rowCount: rows.length,
      fields: profileRows(rows),
      rowsKey: null,
      notes: [`CSV ${csv.headers.length} 列 × ${rows.length} 行`],
    };
  }

  return {
    format: "text",
    fields: [],
    notes: [`文本描述，约 ${trimmed.length} 字符`],
  };
}

function coerceValue(
  raw: string,
  kind: FieldProfile["kind"],
): string | number | boolean | null {
  const v = raw.trim();
  if (v === "") return null;
  if (kind === "number" || kind === "mixed") {
    const n = Number(v);
    if (!Number.isNaN(n) && v !== "") return n;
  }
  if (kind === "boolean") {
    if (v === "true" || v === "1") return true;
    if (v === "false" || v === "0") return false;
  }
  return v;
}

export type EditableTable = {
  profile: DataProfile;
  rows: Record<string, unknown>[];
};

/** 抽出可编辑表格行；非表格数据返回 null */
export function getEditableTable(raw: string): EditableTable | null {
  const profile = profileUserData(raw);
  if (!profile.fields.length || profile.rowsKey === undefined) return null;

  try {
    if (profile.format === "csv" && profile.rowsKey === null) {
      const csv = tryParseCsvPreview(raw.trim());
      if (!csv) return null;
      const rows = csv.rows.map((row) => {
        const obj: Record<string, unknown> = {};
        csv.headers.forEach((h, i) => {
          obj[h] = row[i] ?? "";
        });
        return obj;
      });
      return { profile, rows };
    }

    if (profile.format === "json") {
      const json = JSON.parse(raw.trim());
      if (profile.rowsKey === "root" && Array.isArray(json)) {
        const rows = json.filter((x) => x && typeof x === "object") as Record<
          string,
          unknown
        >[];
        return { profile, rows };
      }
      if (
        typeof profile.rowsKey === "string" &&
        json &&
        typeof json === "object" &&
        !Array.isArray(json)
      ) {
        const arr = (json as Record<string, unknown>)[profile.rowsKey];
        if (!Array.isArray(arr)) return null;
        const rows = arr.filter((x) => x && typeof x === "object") as Record<
          string,
          unknown
        >[];
        return { profile, rows };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function csvEscape(s: string) {
  return s.includes(",") || s.includes('"') || s.includes("\n")
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

/** 将编辑后的行写回原始格式字符串 */
export function writeEditableTable(
  raw: string,
  rows: Record<string, unknown>[],
  profile?: DataProfile,
): string | null {
  const p = profile ?? profileUserData(raw);
  if (p.rowsKey === undefined) return null;

  const normalized = rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const f of p.fields) {
      const cur = row[f.name];
      out[f.name] = coerceValue(
        cur == null ? "" : String(cur),
        f.kind,
      );
    }
    return out;
  });

  if (p.format === "csv" && p.rowsKey === null) {
    const headers = p.fields.map((f) => f.name);
    const lines = [
      headers.join(","),
      ...normalized.map((row) =>
        headers
          .map((h) => csvEscape(row[h] == null ? "" : String(row[h])))
          .join(","),
      ),
    ];
    return lines.join("\n");
  }

  if (p.format !== "json") return null;

  try {
    if (p.rowsKey === "root") {
      return JSON.stringify(normalized, null, 2);
    }
    if (typeof p.rowsKey === "string") {
      const json = JSON.parse(raw.trim());
      if (!json || typeof json !== "object" || Array.isArray(json)) return null;
      const obj = { ...(json as Record<string, unknown>) };
      obj[p.rowsKey] = normalized;
      return JSON.stringify(obj, null, 2);
    }
  } catch {
    return null;
  }
  return null;
}
