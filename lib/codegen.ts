import type { AppSpec, Block } from "./parse";
import { sanitizeChartOption } from "./parse";

export type GeneratedFiles = {
  html: string;
  js: string;
  /** 可编辑的应用数据（AppSpec） */
  json: string;
};

function normalizeBlocks(blocks: Block[]): Block[] {
  return blocks.map((b) => {
    if (b.type !== "chart") return b;
    return {
      ...b,
      option: sanitizeChartOption(
        b.option as Record<string, unknown>,
        b.chartType,
      ),
    };
  });
}

/**
 * 确定性代码生成：固定 HTML/JS 模板 + 独立 app.json。
 * 模型只产出 JSON，不产出完整代码；沙箱内 JS 运行时 fetch app.json。
 */
export function generateCode(spec: AppSpec): GeneratedFiles {
  const title = spec.title || "Atoms App";
  const summary = spec.summary || "";
  const blocks = normalizeBlocks(spec.blocks);
  const json = JSON.stringify({ title, summary, blocks }, null, 2);

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, "&lt;")}</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js"></script>
  <style>
    :root {
      --bg: #f7f8fa;
      --card: #ffffff;
      --text: #1f2937;
      --muted: #6b7280;
      --border: #e5e7eb;
      --accent: #2563eb;
      --insight: #eff6ff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    .wrap { max-width: 1100px; margin: 0 auto; padding: 24px 16px 80px; }
    .header { margin-bottom: 16px; }
    .header h1 { margin: 0 0 8px; font-size: 1.5rem; }
    .header p { margin: 0; color: var(--muted); font-size: 0.95rem; }
    .filter-bar {
      display:none; align-items:center; gap:8px; margin-bottom:16px;
      padding:8px 12px; border:1px solid var(--border); border-radius:12px; background:#fafafa; font-size:12px;
    }
    .filter-bar.show { display:flex; }
    .filter-pill { background:#111827; color:#fff; border-radius:999px; padding:2px 10px; font-weight:600; }
    .filter-clear { margin-left:auto; border:0; background:transparent; color:var(--muted); cursor:pointer; }
    .grid {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 16px;
    }
    .block {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
      min-width: 0;
    }
    .block.clickable { cursor:pointer; }
    .block.clickable:hover, .block.active { box-shadow: 0 0 0 1px #111827; }
    .block h3 { margin: 0 0 12px; font-size: 0.95rem; font-weight: 600; }
    .hint { margin-top:6px; font-size:10px; color:var(--muted); }
    .span-3 { grid-column: span 3; }
    .span-4 { grid-column: span 4; }
    .span-6 { grid-column: span 6; }
    .span-8 { grid-column: span 8; }
    .span-12 { grid-column: span 12; }
    .stat-value { font-size: 1.75rem; font-weight: 700; letter-spacing: -0.02em; }
    .stat-trend { margin-top: 6px; font-size: 0.85rem; color: #059669; }
    .chart { width: 100%; height: 320px; }
    .spark { width: 100%; height: 56px; }
    .table-toolbar { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; }
    .table-toolbar input { height:30px; border:1px solid var(--border); border-radius:8px; padding:0 8px; font-size:12px; width:140px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { border-bottom: 1px solid var(--border); padding: 8px 10px; text-align: left; }
    th { color: var(--muted); font-weight: 600; background: #fafafa; cursor:pointer; user-select:none; }
    tr.row { cursor:pointer; }
    tr.row:hover { background:#f9fafb; }
    tr.row.selected { background:#f3f4f6; }
    .pager { display:flex; justify-content:space-between; align-items:center; margin-top:8px; font-size:12px; color:var(--muted); }
    .pager button { border:1px solid var(--border); background:#fff; border-radius:8px; padding:4px 8px; cursor:pointer; }
    .pager button:disabled { opacity:0.4; cursor:default; }
    .insight {
      background: var(--insight);
      border-color: #bfdbfe;
      white-space: pre-wrap;
    }
    .chip { display:inline-block; margin:0 6px 6px 0; padding:4px 10px; border-radius:999px; border:1px solid var(--border); font-size:12px; cursor:pointer; }
    .chip.active { background:#111827; color:#fff; border-color:#111827; }
    .bar { height:8px; background:#e5e7eb; border-radius:999px; }
    .bar > i { display:block; height:8px; background:#0ea5e9; border-radius:999px; }
    .map-row { width:100%; text-align:left; border:0; background:transparent; padding:8px; border-radius:10px; cursor:pointer; margin-bottom:4px; }
    .map-row:hover, .map-row.active { background:#f3f4f6; }
    label.field { display:block; margin-bottom:10px; font-size:13px; color:var(--muted); }
    label.field input, label.field select { display:block; width:100%; margin-top:4px; padding:8px; border:1px solid var(--border); border-radius:8px; }
    .toast { margin-top:8px; padding:8px 10px; border-radius:8px; background:#ecfdf5; color:#047857; font-size:12px; }
    .drawer {
      position:fixed; right:16px; bottom:16px; width:min(360px, calc(100vw - 32px));
      background:#fff; border:1px solid var(--border); border-radius:16px; padding:16px;
      box-shadow:0 12px 40px rgba(0,0,0,0.12); display:none; z-index:20;
    }
    .drawer.show { display:block; }
    .drawer-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; }
    .drawer dl { margin:0; }
    .drawer .kv { display:flex; justify-content:space-between; gap:12px; padding:6px 0; border-bottom:1px solid var(--border); font-size:13px; }
    .drawer .kv dt { color:var(--muted); }
    .drawer .kv dd { margin:0; font-weight:600; }
    @media (max-width: 900px) {
      .span-3, .span-4, .span-6 { grid-column: span 12; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="header">
      <h1 id="app-title"></h1>
      <p id="app-summary"></p>
    </header>
    <div id="filter-bar" class="filter-bar">
      <span>当前筛选</span>
      <span id="filter-pill" class="filter-pill"></span>
      <button type="button" class="filter-clear" id="filter-clear">清除</button>
    </div>
    <div id="app-root" class="grid"></div>
  </div>
  <div id="drawer" class="drawer">
    <div class="drawer-head">
      <strong>行详情</strong>
      <button type="button" id="drawer-close">关闭</button>
    </div>
    <dl id="drawer-body"></dl>
  </div>
  <script src="./app.js"></script>
</body>
</html>`;

  const js = `/* generated by lib/codegen.ts — loads ./app.json */
var APP = { title: "", summary: "", blocks: [] };
var STATE = {
  filter: "",
  tableRows: {},
  tableMeta: {},
  selected: null
};

function resetStateFromApp() {
  STATE.filter = "";
  STATE.tableRows = {};
  STATE.tableMeta = {};
  STATE.selected = null;
  (APP.blocks || []).forEach(function (b) {
    if (b.type === "table") {
      STATE.tableRows[b.id] = (b.rows || []).map(function (r) { return r.slice(); });
      STATE.tableMeta[b.id] = { search: "", sortCol: null, sortDir: "asc", page: 0 };
    }
  });
}

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html != null) node.innerHTML = html;
  return node;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function spanClass(block) {
  if (block.colSpan === 3 || block.colSpan === 4 || block.colSpan === 6 || block.colSpan === 8 || block.colSpan === 12) {
    return "span-" + block.colSpan;
  }
  if (block.type === "stat" || block.type === "sparkline") return "span-3";
  if (block.type === "filter") return "span-4";
  if (block.type === "chart" || block.type === "table" || block.type === "form" || block.type === "map") return "span-6";
  return "span-12";
}

function setFilter(v) {
  STATE.filter = v || "";
  STATE.selected = null;
  renderAll();
}

function rowMatch(row, filter) {
  if (!filter) return true;
  return row.some(function (cell) {
    return String(cell == null ? "" : cell).indexOf(filter) !== -1;
  });
}

function filterChartOption(option, chartType, filter) {
  if (!filter) return option;
  var next = JSON.parse(JSON.stringify(option || {}));
  if (chartType === "pie") {
    (next.series || []).forEach(function (s) {
      s.data = (s.data || []).filter(function (d) {
        if (d && typeof d === "object" && d.name != null) return String(d.name).indexOf(filter) !== -1;
        return String(d).indexOf(filter) !== -1;
      });
    });
    return next;
  }
  var cats = next.xAxis && Array.isArray(next.xAxis.data) ? next.xAxis.data : null;
  if (!cats) return next;
  var keep = [];
  cats.forEach(function (c, i) { if (String(c).indexOf(filter) !== -1) keep.push(i); });
  if (!keep.length) return next;
  next.xAxis.data = keep.map(function (i) { return cats[i]; });
  (next.series || []).forEach(function (s) {
    var data = s.data || [];
    s.data = keep.map(function (i) { return data[i]; });
  });
  return next;
}

function renderStat(block) {
  var active = block.filterValue && STATE.filter === block.filterValue;
  const card = el("div", "block " + spanClass(block) + (block.filterValue ? " clickable" : "") + (active ? " active" : ""));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  card.appendChild(el("div", "stat-value", escapeHtml(block.value)));
  if (block.trend) card.appendChild(el("div", "stat-trend", escapeHtml(block.trend)));
  if (block.filterValue) {
    card.appendChild(el("div", "hint", "点击筛选"));
    card.onclick = function () {
      setFilter(active ? "" : block.filterValue);
    };
  }
  return card;
}

function renderChart(block) {
  const card = el("div", "block " + spanClass(block));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  const chartDiv = el("div", "chart");
  chartDiv.id = "chart-" + block.id;
  card.appendChild(chartDiv);
  card.appendChild(el("div", "hint", "点击筛选"));
  queueMicrotask(function () {
    if (!window.echarts) return;
    const chart = window.echarts.init(chartDiv);
    var option = filterChartOption(block.option || {}, block.chartType, STATE.filter);
    chart.setOption(option);
    chart.on("click", function (params) {
      var name = params && params.name != null ? String(params.name) : "";
      if (!name) return;
      setFilter(STATE.filter === name ? "" : name);
    });
    window.addEventListener("resize", function () { chart.resize(); });
  });
  return card;
}

function renderInsight(block) {
  const card = el("div", "block insight " + spanClass(block));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  card.appendChild(el("div", null, escapeHtml(block.text || "")));
  return card;
}

function renderForm(block) {
  const card = el("div", "block " + spanClass(block));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  var inputs = [];
  (block.fields || []).forEach(function (f) {
    const lab = el("label", "field", escapeHtml(f.label));
    var control;
    if (f.inputType === "select") {
      control = document.createElement("select");
      control.name = f.name;
      var empty = document.createElement("option");
      empty.value = ""; empty.textContent = "请选择";
      control.appendChild(empty);
      (f.options || []).forEach(function (o) {
        var op = document.createElement("option");
        op.value = o; op.textContent = o;
        control.appendChild(op);
      });
    } else {
      control = document.createElement("input");
      control.name = f.name;
      control.type = f.inputType === "number" ? "number" : "text";
      if (f.placeholder) control.placeholder = f.placeholder;
    }
    lab.appendChild(control);
    inputs.push(control);
    card.appendChild(lab);
  });
  const btn = el("button", null, escapeHtml(block.submitLabel || "提交"));
  var toast = el("div", "toast");
  toast.style.display = "none";
  btn.onclick = function () {
    var values = inputs.map(function (c) { return c.value; });
    if (block.targetTableId && STATE.tableRows[block.targetTableId]) {
      var cols = null;
      (APP.blocks || []).forEach(function (b) {
        if (b.id === block.targetTableId && b.type === "table") cols = b.columns;
      });
      var row = (cols || []).map(function (_, i) { return values[i] != null ? values[i] : ""; });
      STATE.tableRows[block.targetTableId].push(row);
      toast.textContent = "已写入报告";
      toast.style.display = "block";
      inputs.forEach(function (c) { c.value = ""; });
      renderAll();
      return;
    }
    toast.textContent = JSON.stringify(values);
    toast.style.display = "block";
  };
  card.appendChild(btn);
  card.appendChild(toast);
  return card;
}

function renderFilter(block) {
  const card = el("div", "block " + spanClass(block));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  const wrap = el("div");
  const options = [""].concat(block.options || []);
  options.forEach(function (o) {
    const chip = el("span", "chip" + ((o || "") === (STATE.filter || "") ? " active" : ""), escapeHtml(o || "全部"));
    chip.onclick = function () { setFilter(o); };
    wrap.appendChild(chip);
  });
  card.appendChild(wrap);
  return card;
}

function renderSparkline(block) {
  const card = el("div", "block " + spanClass(block));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  card.appendChild(el("div", "stat-value", escapeHtml(block.value)));
  if (block.trend) card.appendChild(el("div", "stat-trend", escapeHtml(block.trend)));
  const chartDiv = el("div", "spark");
  card.appendChild(chartDiv);
  queueMicrotask(function () {
    if (!window.echarts) return;
    const chart = window.echarts.init(chartDiv);
    chart.setOption({
      grid: { left: 0, right: 0, top: 8, bottom: 0 },
      xAxis: { type: "category", show: false, data: (block.data || []).map(function (_, i) { return i; }) },
      yAxis: { type: "value", show: false },
      series: [{ type: "line", data: block.data || [], smooth: true, symbol: "none", areaStyle: { opacity: 0.15 } }]
    });
  });
  return card;
}

function renderMap(block) {
  const card = el("div", "block " + spanClass(block));
  card.appendChild(el("h3", null, escapeHtml(block.title)));
  var max = 1;
  (block.points || []).forEach(function (p) {
    var n = Number(p.value) || 1;
    if (n > max) max = n;
  });
  (block.points || []).forEach(function (p) {
    var active = STATE.filter === p.name;
    var row = el("button", "map-row" + (active ? " active" : ""));
    row.type = "button";
    row.appendChild(el("div", null, escapeHtml(p.name) + (p.value != null ? " · " + escapeHtml(p.value) : "")));
    var bar = el("div", "bar");
    var fill = document.createElement("i");
    fill.style.width = Math.round(((Number(p.value) || 1) / max) * 100) + "%";
    bar.appendChild(fill);
    row.appendChild(bar);
    row.onclick = function () { setFilter(active ? "" : p.name); };
    card.appendChild(row);
  });
  card.appendChild(el("div", "hint", "点击筛选"));
  return card;
}

function renderTable(block) {
  const card = el("div", "block " + spanClass(block));
  var meta = STATE.tableMeta[block.id] || { search: "", sortCol: null, sortDir: "asc", page: 0 };
  STATE.tableMeta[block.id] = meta;
  var toolbar = el("div", "table-toolbar");
  var titleWrap = el("div");
  titleWrap.appendChild(el("h3", null, escapeHtml(block.title)));
  toolbar.appendChild(titleWrap);
  if (block.searchable !== false) {
    var input = document.createElement("input");
    input.placeholder = "搜索表格…";
    input.value = meta.search || "";
    input.oninput = function () {
      meta.search = input.value;
      meta.page = 0;
      renderAll();
    };
    toolbar.appendChild(input);
  }
  card.appendChild(toolbar);

  var rows = (STATE.tableRows[block.id] || block.rows || []).filter(function (row) {
    return rowMatch(row, STATE.filter);
  });
  if (meta.search) {
    var q = String(meta.search).toLowerCase();
    rows = rows.filter(function (row) {
      return row.some(function (cell) {
        return String(cell == null ? "" : cell).toLowerCase().indexOf(q) !== -1;
      });
    });
  }
  if (meta.sortCol != null) {
    var col = meta.sortCol;
    var dir = meta.sortDir === "desc" ? -1 : 1;
    rows = rows.slice().sort(function (a, b) {
      var av = a[col]; var bv = b[col];
      var an = Number(av); var bn = Number(bv);
      var cmp = (!isNaN(an) && !isNaN(bn) && av !== "" && bv !== "")
        ? an - bn
        : String(av == null ? "" : av).localeCompare(String(bv == null ? "" : bv), "zh");
      return cmp * dir;
    });
  }

  var pageSize = block.pageSize || 8;
  var totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  if (meta.page >= totalPages) meta.page = totalPages - 1;
  var pageRows = rows.slice(meta.page * pageSize, meta.page * pageSize + pageSize);

  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  (block.columns || []).forEach(function (c, i) {
    var mark = meta.sortCol === i ? (meta.sortDir === "asc" ? " ↑" : " ↓") : "";
    var th = el("th", null, escapeHtml(c) + mark);
    th.onclick = function () {
      if (meta.sortCol === i) meta.sortDir = meta.sortDir === "asc" ? "desc" : "asc";
      else { meta.sortCol = i; meta.sortDir = "asc"; }
      renderAll();
    };
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  pageRows.forEach(function (row, idx) {
    const tr = el("tr", "row");
    var key = block.id + "-" + (meta.page * pageSize + idx);
    if (STATE.selected && STATE.selected.key === key) tr.className += " selected";
    tr.onclick = function () {
      STATE.selected = { key: key, columns: block.columns || [], row: row };
      renderAll();
    };
    row.forEach(function (cell) {
      tr.appendChild(el("td", null, escapeHtml(cell == null ? "" : cell)));
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  card.appendChild(table);

  if (totalPages > 1) {
    var pager = el("div", "pager");
    var prev = el("button", null, "上一页");
    prev.disabled = meta.page <= 0;
    prev.onclick = function () { meta.page -= 1; renderAll(); };
    var next = el("button", null, "下一页");
    next.disabled = meta.page >= totalPages - 1;
    next.onclick = function () { meta.page += 1; renderAll(); };
    pager.appendChild(prev);
    pager.appendChild(el("span", null, (meta.page + 1) + " / " + totalPages + " · " + rows.length + " 行"));
    pager.appendChild(next);
    card.appendChild(pager);
  }
  return card;
}

function renderBlock(block) {
  switch (block.type) {
    case "stat": return renderStat(block);
    case "chart": return renderChart(block);
    case "table": return renderTable(block);
    case "insight": return renderInsight(block);
    case "form": return renderForm(block);
    case "filter": return renderFilter(block);
    case "sparkline": return renderSparkline(block);
    case "map": return renderMap(block);
    default: return el("div", "block span-12", "未知 block: " + escapeHtml(block.type));
  }
}

function renderDrawer() {
  var drawer = document.getElementById("drawer");
  var body = document.getElementById("drawer-body");
  if (!drawer || !body) return;
  if (!STATE.selected) {
    drawer.className = "drawer";
    return;
  }
  drawer.className = "drawer show";
  body.innerHTML = "";
  STATE.selected.columns.forEach(function (col, i) {
    var kv = el("div", "kv");
    kv.appendChild(el("dt", null, escapeHtml(col)));
    kv.appendChild(el("dd", null, escapeHtml(STATE.selected.row[i] == null ? "" : STATE.selected.row[i])));
    body.appendChild(kv);
  });
}

function renderAll() {
  document.getElementById("app-title").textContent = APP.title || "Atoms App";
  document.getElementById("app-summary").textContent = APP.summary || "";
  var bar = document.getElementById("filter-bar");
  var pill = document.getElementById("filter-pill");
  if (STATE.filter) {
    bar.className = "filter-bar show";
    pill.textContent = STATE.filter;
  } else {
    bar.className = "filter-bar";
  }
  const root = document.getElementById("app-root");
  root.innerHTML = "";
  (APP.blocks || []).forEach(function (block) {
    if (block.type === "form") return; // 数据增删改在产品「数据源」页
    root.appendChild(renderBlock(block));
  });
  renderDrawer();
}

document.getElementById("filter-clear").onclick = function () { setFilter(""); };
document.getElementById("drawer-close").onclick = function () {
  STATE.selected = null;
  renderAll();
};

fetch("./app.json")
  .then(function (res) {
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  })
  .then(function (data) {
    APP = data || { title: "", summary: "", blocks: [] };
    resetStateFromApp();
    renderAll();
  })
  .catch(function (err) {
    var root = document.getElementById("app-root");
    if (root) root.textContent = "Failed to load app.json: " + (err && err.message ? err.message : err);
  });
`;

  return { html, js, json };
}
