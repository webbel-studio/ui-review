import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createUiReviewHandler } from "./server.js";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "ui-review-server-"));
  vi.stubEnv("NODE_ENV", "development");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function request(
  overrides: {
    method?: string;
    host?: string | null;
    origin?: string | null;
    contentType?: string | null;
    body?: string | ReadableStream<Uint8Array>;
  } = {},
): Request {
  const headers = new Headers();
  const host = overrides.host === undefined ? "localhost:3210" : overrides.host;
  const origin = overrides.origin === undefined ? "http://localhost:3210" : overrides.origin;
  const contentType = overrides.contentType === undefined ? "text/markdown" : overrides.contentType;
  if (host !== null) headers.set("host", host);
  if (origin !== null) headers.set("origin", origin);
  if (contentType !== null) headers.set("content-type", contentType);
  const method = overrides.method ?? "POST";
  const init: RequestInit & { duplex?: string } = { method, headers };
  if (method !== "GET" && method !== "HEAD") {
    init.body = overrides.body ?? "# UI review request\n";
  }
  if (overrides.body instanceof ReadableStream) init.duplex = "half";
  return new Request("http://localhost:3210/api/dev/ui-review", init);
}

async function outputExists(): Promise<boolean> {
  try {
    await stat(path.join(root, ".ui-review", "request.md"));
    return true;
  } catch {
    return false;
  }
}

describe("createUiReviewHandler", () => {
  it("writes the request and a .gitignore, returning only the relative path", async () => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ path: ".ui-review/request.md" });
    expect(await readFile(path.join(root, ".ui-review", "request.md"), "utf8")).toBe(
      "# UI review request\n",
    );
    expect(await readFile(path.join(root, ".ui-review", ".gitignore"), "utf8")).toBe("*\n");
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("returns 404 in production before any other check", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ host: "evil.example.com", origin: null }));
    expect(res.status).toBe(404);
    expect(await outputExists()).toBe(false);
  });

  it("rejects non-POST with 405", async () => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ method: "GET", body: undefined }));
    expect(res.status).toBe(405);
  });

  it.each([
    ["missing host", { host: null }],
    [
      "public host (DNS rebinding shape)",
      { host: "evil.example.com", origin: "http://evil.example.com" },
    ],
    ["LAN host", { host: "192.168.1.10:3210", origin: "http://192.168.1.10:3210" }],
    [
      "lookalike localhost",
      { host: "localhost.evil.example.com", origin: "http://localhost.evil.example.com" },
    ],
  ])("rejects %s with 403", async (_name, overrides) => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request(overrides));
    expect(res.status).toBe(403);
    expect(await outputExists()).toBe(false);
  });

  it.each([
    ["127.0.0.1:3210", "http://127.0.0.1:3210"],
    ["[::1]:3210", "http://[::1]:3210"],
    ["app.localhost:3210", "http://app.localhost:3210"],
    ["localhost", "http://localhost"],
  ])("allows loopback host %s", async (host, origin) => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ host, origin }));
    expect(res.status).toBe(200);
  });

  it("allows explicitly configured hosts only", async () => {
    const handler = createUiReviewHandler({ root, allowedHosts: ["dev.internal"] });
    expect(
      (await handler(request({ host: "dev.internal:3210", origin: "http://dev.internal:3210" })))
        .status,
    ).toBe(200);
    expect(
      (
        await handler(
          request({ host: "other.internal:3210", origin: "http://other.internal:3210" }),
        )
      ).status,
    ).toBe(403);
  });

  it.each([
    ["missing origin", { origin: null }],
    ["origin null", { origin: "null" }],
    ["cross-origin", { origin: "http://evil.example.com" }],
    ["different port", { origin: "http://localhost:9999" }],
    ["garbage origin", { origin: "not a url" }],
  ])("rejects %s with 403", async (_name, overrides) => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request(overrides));
    expect(res.status).toBe(403);
    expect(await outputExists()).toBe(false);
  });

  it.each([
    ["text/plain", "text/plain"],
    ["missing", null],
    ["application/json", "application/json"],
  ])("rejects content-type %s with 415", async (_name, contentType) => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ contentType }));
    expect(res.status).toBe(415);
  });

  it("accepts text/markdown with parameters", async () => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ contentType: "text/markdown; charset=utf-8" }));
    expect(res.status).toBe(200);
  });

  it("rejects bodies over 512 KiB while streaming with 413", async () => {
    const handler = createUiReviewHandler({ root });
    const chunk = new Uint8Array(256 * 1024).fill(97);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    const res = await handler(request({ body }));
    expect(res.status).toBe(413);
    expect(await outputExists()).toBe(false);
  });

  it("accepts a body of exactly 512 KiB", async () => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ body: "a".repeat(512 * 1024) }));
    expect(res.status).toBe(200);
  });

  it("rejects an empty body with 400", async () => {
    const handler = createUiReviewHandler({ root });
    const res = await handler(request({ body: "" }));
    expect(res.status).toBe(400);
  });

  it("finds the root by searching upward for .git (worktree file included)", async () => {
    const { mkdir, writeFile } = await import("node:fs/promises");
    await writeFile(path.join(root, ".git"), "gitdir: /elsewhere/.git/worktrees/x\n");
    const nested = path.join(root, "apps", "web");
    await mkdir(nested, { recursive: true });
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(nested);
    try {
      const handler = createUiReviewHandler();
      const res = await handler(request());
      expect(res.status).toBe(200);
      expect(await outputExists()).toBe(true);
    } finally {
      cwd.mockRestore();
    }
  });

  it("falls back to cwd when no .git is found", async () => {
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
    try {
      const handler = createUiReviewHandler();
      const res = await handler(request());
      expect(res.status).toBe(200);
      expect(await outputExists()).toBe(true);
    } finally {
      cwd.mockRestore();
    }
  });
});
