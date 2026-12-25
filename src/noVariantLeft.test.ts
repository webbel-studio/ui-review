import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 比較用の <Variant> は作業中だけのもの。比べ終わったら AI に確定させて消す。
 * 残ったままコミット・マージしないよう、使っている場所があれば落とす。
 */
const repoRoot = path.resolve(__dirname, "../../..");
const roots = ["apps", "packages", "tools"].map((d) => path.join(repoRoot, d));
const SKIP = new Set(["node_modules", ".next", "dist", "storybook-static", ".open-next"]);

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx?$/.test(name)) yield full;
  }
}

describe("<Variant> の消し忘れ", () => {
  it("比較用の <Variant> がどこにも残っていない", () => {
    const own = path.join(repoRoot, "tools/ui-review");
    const left: string[] = [];
    for (const root of roots) {
      for (const file of sourceFiles(root)) {
        if (file.startsWith(own)) continue;
        if (/<Variant[\s>]/.test(readFileSync(file, "utf8")))
          left.push(path.relative(repoRoot, file));
      }
    }
    expect(left, "UI レビューパネルで案を選び、「AI に渡す」で確定させてください").toEqual([]);
  });
});
