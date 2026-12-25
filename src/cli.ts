#!/usr/bin/env node
/**
 * `webbel-ui-review check` — fail if a <Variant> comparison was left behind.
 *
 * Searches the files git knows about (tracked plus untracked-but-not-ignored,
 * so .gitignore is respected and no skip list is needed) for imports of
 * "@webbel/ui-review/variant".
 *
 * Exit codes: 0 = none left, 1 = leftovers found (paths printed),
 * 2 = could not run (not a git repository, unknown command, ...).
 */

import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const VARIANT_IMPORT = "@webbel/ui-review/variant";
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".mdx"]);

export function findVariantFiles(cwd: string): string[] {
  // Scan the whole repository even when invoked from a subdirectory
  // (a monorepo CI step with a working-directory must not miss siblings).
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    cwd,
    encoding: "utf8",
  }).trim();
  const out = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const left: string[] = [];
  for (const file of out.split("\0")) {
    if (!file || !SOURCE_EXTENSIONS.has(path.extname(file))) continue;
    let content: string;
    try {
      content = readFileSync(path.join(root, file), "utf8");
    } catch {
      continue; // deleted but still listed, unreadable, etc.
    }
    if (content.includes(VARIANT_IMPORT)) left.push(file);
  }
  return left.sort();
}

export function runCheck(cwd: string): number {
  let left: string[];
  try {
    left = findVariantFiles(cwd);
  } catch (error) {
    console.error(
      `webbel-ui-review check: could not list files with git (${error instanceof Error ? error.message : String(error)})`,
    );
    return 2;
  }
  if (left.length === 0) {
    console.log("webbel-ui-review check: no <Variant> leftovers.");
    return 0;
  }
  console.error("webbel-ui-review check: <Variant> comparisons are still in the tree:");
  for (const file of left) console.error(`  ${file}`);
  console.error("Pick an option in the UI review panel, send it to your AI, and remove them.");
  return 1;
}

function main(argv: string[]): number {
  if (argv[0] !== "check" || argv.length > 1) {
    console.error("Usage: webbel-ui-review check");
    console.error("       npx @webbel/ui-review check");
    return 2;
  }
  return runCheck(process.cwd());
}

const invokedAs = process.argv[1];
// argv[1] is the node_modules/.bin symlink under npx/npm scripts, while
// import.meta.url is the real path; compare real paths or main never runs.
let isMain = false;
try {
  isMain = !!invokedAs && import.meta.url === pathToFileURL(realpathSync(invokedAs)).href;
} catch {
  isMain = false;
}
if (isMain) {
  process.exitCode = main(process.argv.slice(2));
}
