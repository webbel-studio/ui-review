import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { findVariantFiles, runCheck } from "./cli.js";

let root: string;

function git(...args: string[]) {
  execFileSync("git", args, { cwd: root, stdio: "ignore" });
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "ui-review-cli-"));
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
});

describe("webbel-ui-review check", () => {
  it("exits 0 when no variant import is left", async () => {
    await writeFile(
      path.join(root, "page.tsx"),
      "export default function Page() { return null; }\n",
    );
    expect(findVariantFiles(root)).toEqual([]);
    expect(runCheck(root)).toBe(0);
  });

  it("exits 1 and lists files importing the variant entry (tracked and untracked)", async () => {
    await writeFile(
      path.join(root, "tracked.tsx"),
      'import { Variant } from "@webbel/ui-review/variant";\n',
    );
    git("add", "tracked.tsx");
    git("commit", "-qm", "add");
    await mkdir(path.join(root, "app"));
    await writeFile(
      path.join(root, "app", "untracked.mdx"),
      'import { Variant } from "@webbel/ui-review/variant";\n',
    );
    expect(findVariantFiles(root)).toEqual(["app/untracked.mdx", "tracked.tsx"]);
    expect(runCheck(root)).toBe(1);
  });

  it("respects .gitignore and ignores non-source files", async () => {
    await writeFile(path.join(root, ".gitignore"), "ignored/\n");
    await mkdir(path.join(root, "ignored"));
    await writeFile(
      path.join(root, "ignored", "x.tsx"),
      'import { Variant } from "@webbel/ui-review/variant";\n',
    );
    await writeFile(path.join(root, "notes.txt"), "@webbel/ui-review/variant\n");
    expect(findVariantFiles(root)).toEqual([]);
    expect(runCheck(root)).toBe(0);
  });

  it("does not flag unrelated Variant components or the main entry", async () => {
    await writeFile(
      path.join(root, "page.tsx"),
      'import { UiReviewMount } from "@webbel/ui-review";\nconst Variant = () => null;\n',
    );
    expect(runCheck(root)).toBe(0);
  });

  it("scans the whole repo when run from a subdirectory", async () => {
    await mkdir(path.join(root, "sub"));
    await writeFile(
      path.join(root, "page.tsx"),
      'import { Variant } from "@webbel/ui-review/variant";\n',
    );
    expect(findVariantFiles(path.join(root, "sub"))).toEqual(["page.tsx"]);
  });

  it("runs main when invoked through a bin symlink (npx / npm scripts)", async () => {
    // Regression: argv[1] is the .bin symlink, import.meta.url the real
    // path; comparing unresolved paths made the CLI exit 0 silently.
    await writeFile(
      path.join(root, "page.tsx"),
      'import { Variant } from "@webbel/ui-review/variant";\n',
    );
    const link = path.join(root, "webbel-ui-review");
    await symlink(path.resolve("src/cli.ts"), link);
    const run = (args: string[]) =>
      spawnSync(process.execPath, ["--experimental-strip-types", link, ...args], {
        cwd: root,
        encoding: "utf8",
      });
    const res = run(["check"]);
    expect(res.status).toBe(1);
    expect(res.stderr).toContain("page.tsx");
    const bad = run(["bogus"]);
    expect(bad.status).toBe(2);
  });

  it("exits 2 outside a git repository", async () => {
    const plain = await mkdtemp(path.join(tmpdir(), "ui-review-plain-"));
    expect(runCheck(plain)).toBe(2);
  });
});
