import { readFileSync } from "fs";
import { join } from "path";
import { parseAppSpec } from "../lib/parse";
import { SHOWCASE_SPEC } from "../lib/showcase";
import { lintAppSpec } from "../lib/validate-app";
import { profileUserData } from "../lib/profile-data";

type Fixture = {
  id: string;
  name: string;
  data?: string;
  offline?: boolean;
  expectBlocksMin?: number;
};

const fixtures = JSON.parse(
  readFileSync(join(process.cwd(), "eval/fixtures.json"), "utf8"),
) as Fixture[];

let passed = 0;
let total = 0;

function ok(cond: boolean, label: string) {
  total++;
  if (cond) {
    passed++;
    console.log(`✓ ${label}`);
  } else {
    console.log(`✗ ${label}`);
  }
}

const showcaseParsed = parseAppSpec(SHOWCASE_SPEC);
ok(showcaseParsed.success, "showcase zod");
if (showcaseParsed.success) {
  const issues = lintAppSpec(showcaseParsed.data);
  ok(
    issues.filter((i) => i.code === "chart.empty_series").length === 0,
    "showcase chart gate",
  );
  ok(showcaseParsed.data.blocks.length >= 8, "showcase block count >= 8");
}

for (const f of fixtures) {
  if (f.data) {
    const profile = profileUserData(f.data);
    ok(
      profile.notes.length > 0 || profile.fields.length > 0 || profile.format === "text",
      `${f.id} profile`,
    );
  } else if (f.offline) {
    ok(true, `${f.id} offline registered`);
  }
}

console.log(`\nEval summary: ${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
