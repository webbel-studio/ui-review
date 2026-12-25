/**
 * Production-exclusion check (DESIGN §3): pack the package, install the
 * tarball into a copy of examples/next, production-build with Turbopack and
 * webpack, and verify the panel is absent from the delivered output while
 * present in dist. Also starts each build and checks the save route 404s.
 *
 * Source maps are excluded from the grep: they are not delivered code
 * (browser maps are off by default; server maps stay on the server), and
 * they embed the mount's own source, which mentions the panel import.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MARKERS = ["data-ui-review-root", "uir-panel"];

function run(command, args, options = {}) {
  console.log(`$ ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed with ${result.status}`);
  }
  return result;
}

function grepTree(dir, markers) {
  const hits = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const full = path.join(current, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (!name.endsWith(".map")) {
        const content = readFileSync(full, "utf8");
        for (const marker of markers) {
          if (content.includes(marker)) hits.push(`${path.relative(dir, full)}: ${marker}`);
        }
      }
    }
  };
  walk(dir);
  return hits;
}

async function waitForServer(port, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) throw new Error(`server on ${port} did not start`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

async function checkBuild(label, buildArgs, port, appDir) {
  console.log(`\n== ${label} ==`);
  rmSync(path.join(appDir, ".next"), { recursive: true, force: true });
  run("npx", ["next", "build", ...buildArgs], { cwd: appDir });
  for (const part of ["static", "server"]) {
    const hits = grepTree(path.join(appDir, ".next", part), MARKERS);
    if (hits.length > 0) {
      throw new Error(`panel markers found in .next/${part} (${label}):\n${hits.join("\n")}`);
    }
    console.log(`.next/${part}: 0 panel markers`);
  }
  // detached: own process group, so the whole tree (npx -> next-server)
  // can be killed; killing only the npx wrapper leaves next-server holding
  // the stdio pipes and this script never exits.
  const server = spawn("npx", ["next", "start", "--port", String(port)], {
    cwd: appDir,
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
    shell: process.platform === "win32",
  });
  let serverLog = "";
  server.stdout.on("data", (chunk) => {
    serverLog = (serverLog + chunk).slice(-4000);
  });
  server.stderr.on("data", (chunk) => {
    serverLog = (serverLog + chunk).slice(-4000);
  });
  const killGroup = (signal) => {
    try {
      if (process.platform === "win32") server.kill(signal);
      else process.kill(-server.pid, signal);
    } catch {
      // already gone
    }
  };
  const onInterrupt = () => {
    killGroup("SIGTERM");
    process.exit(130);
  };
  process.once("SIGINT", onInterrupt);
  try {
    try {
      await waitForServer(port);
    } catch (error) {
      throw new Error(`${error.message}\nserver output:\n${serverLog}`);
    }
    const res = await fetch(`http://127.0.0.1:${port}/api/dev/ui-review`, {
      method: "POST",
      headers: { "content-type": "text/markdown", origin: `http://127.0.0.1:${port}` },
      body: "# request\n",
    });
    if (res.status !== 404) {
      throw new Error(`save route returned ${res.status} in production (${label}), expected 404`);
    }
    console.log("save route: 404 in production");
  } finally {
    process.removeListener("SIGINT", onInterrupt);
    killGroup("SIGTERM");
    await Promise.race([
      new Promise((resolve) => server.once("exit", resolve)),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
    killGroup("SIGKILL");
  }
}

const work = mkdtempSync(path.join(tmpdir(), "ui-review-production-"));
try {
  run("npm", ["run", "build"], { cwd: root });
  const pack = spawnSync("npm", ["pack", "--json"], { cwd: root, encoding: "utf8" });
  if (pack.status !== 0) throw new Error(`npm pack failed: ${pack.stderr}`);
  const [packed] = JSON.parse(pack.stdout);
  const files = packed.files.map((f) => f.path);
  console.log(`packed ${packed.filename}: ${files.length} files`);
  for (const required of [
    "dist/index.js",
    "dist/cli.js",
    "dist/server.js",
    "AI.md",
    "CHANGELOG.md",
    "README.md",
    "LICENSE",
  ]) {
    if (!files.includes(required)) throw new Error(`tarball is missing ${required}`);
  }
  for (const file of files) {
    if (file.startsWith("src/") || file.startsWith("examples/") || file.includes(".test.")) {
      throw new Error(`tarball should not contain ${file}`);
    }
  }
  const tarball = path.join(root, packed.filename);

  // The markers must exist in dist, or the grep below could pass vacuously.
  const distHits = grepTree(path.join(root, "dist"), MARKERS);
  for (const marker of MARKERS) {
    if (!distHits.some((hit) => hit.endsWith(marker))) {
      throw new Error(`marker ${marker} not found in dist; production grep would be vacuous`);
    }
  }
  console.log("dist contains both markers (grep is not vacuous)");

  const appDir = path.join(work, "app");
  cpSync(path.join(root, "examples", "next"), appDir, {
    recursive: true,
    filter: (src) => !src.includes("node_modules") && !src.includes(".next"),
  });
  const pkgPath = path.join(appDir, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  pkg.devDependencies["@webbel/ui-review"] = `file:${tarball}`;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  run("npm", ["install", "--no-audit", "--no-fund"], { cwd: appDir });

  await checkBuild("Turbopack", [], 3310, appDir);
  await checkBuild("webpack", ["--webpack"], 3311, appDir);
  console.log("\nProduction exclusion check passed.");
} finally {
  rmSync(work, { recursive: true, force: true });
  for (const name of readdirSync(root)) {
    if (name.endsWith(".tgz")) rmSync(path.join(root, name));
  }
}
