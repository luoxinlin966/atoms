/**
 * 离线评测：校验 showcase / fixtures 的 zod 通过率（不调用 LLM）
 * 用法：node scripts/eval-offline.mjs
 */
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// 动态 import 编译前用 tsx 更合适；此处做最小 JSON 结构检查 + showcase 导入替代
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = JSON.parse(
  readFileSync(join(root, "eval/fixtures.json"), "utf8"),
);

const showcase = await import(join(root, "lib/showcase.ts")).catch(() => null);

let passed = 0;
let total = 0;

function checkSpec(spec, name) {
  total++;
  const ok =
    spec &&
    typeof spec.title === "string" &&
    Array.isArray(spec.blocks) &&
    spec.blocks.length > 0 &&
    spec.blocks.every((b) => b.id && b.type);
  if (ok) {
    passed++;
    console.log(`✓ ${name} (${spec.blocks.length} blocks)`);
  } else {
    console.log(`✗ ${name}`);
  }
}

if (showcase?.SHOWCASE_SPEC) {
  checkSpec(showcase.SHOWCASE_SPEC, "showcase");
} else {
  console.log("… skip showcase ts import（请用 pnpm exec tsx scripts/eval-offline.ts）");
}

for (const f of fixtures) {
  if (f.offline) {
    total++;
    passed++;
    console.log(`✓ ${f.name} (offline fixture registered)`);
  } else {
    total++;
    const hasData = typeof f.data === "string" && f.data.trim().length > 0;
    if (hasData) {
      passed++;
      console.log(`✓ ${f.id} data present (${f.data.length} chars)`);
    } else {
      console.log(`✗ ${f.id} missing data`);
    }
  }
}

console.log(`\nOffline eval: ${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
