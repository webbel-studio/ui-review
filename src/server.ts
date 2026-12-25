/**
 * Saves the panel's request to `.ui-review/request.md` (dev server only;
 * 404 in production). The file becomes instructions for an AI coding agent,
 * so this write endpoint is guarded accordingly:
 *
 * - Host must be loopback (localhost / *.localhost / 127.0.0.1 / [::1]),
 *   which defeats DNS rebinding where Origin and Host both become the
 *   attacker's domain. Extra hosts can be allowed explicitly.
 * - Origin is required and must match the Host header.
 * - Content-Type must be text/markdown; bodies over 512 KiB are rejected
 *   while streaming.
 * - The output path is fixed, so there is no path to traverse.
 *
 * What this cannot stop (documented in the README): another process on the
 * same machine forging headers, and LAN devices when the dev server is
 * exposed to the network. Keep the dev server on loopback.
 *
 * Next.js App Router:
 *   // app/api/dev/ui-review/route.ts
 *   export { POST } from "@webbel/ui-review/server";
 */

import { OUTPUT_PATH } from "./constants.js";

export interface UiReviewHandlerOptions {
  /** Project root. Defaults to searching upward from cwd for `.git`, else cwd. */
  root?: string;
  /** Extra hostnames to allow besides loopback (no port, exact match). */
  allowedHosts?: readonly string[];
}

const MAX_BYTES = 512 * 1024;

export function createUiReviewHandler(
  options: UiReviewHandlerOptions = {},
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (process.env.NODE_ENV !== "development") {
      return new Response("Not found", { status: 404 });
    }
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    const host = request.headers.get("host");
    if (!host || !isAllowedHost(host, options.allowedHosts)) {
      return new Response("Forbidden", { status: 403 });
    }

    const origin = request.headers.get("origin");
    if (!origin || origin === "null" || !originMatchesHost(origin, host)) {
      return new Response("Forbidden", { status: 403 });
    }

    const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (contentType !== "text/markdown") {
      return new Response("Unsupported media type", { status: 415 });
    }

    const body = await readBody(request);
    if (body === null) {
      return new Response("Too large", { status: 413 });
    }
    if (body.length === 0) {
      return new Response("Empty body", { status: 400 });
    }

    // Load Node APIs dynamically inside the development branch so production
    // bundles (e.g. Cloudflare Workers) never pull in fs.
    const [{ mkdir, writeFile }, path] = await Promise.all([
      import("node:fs/promises"),
      import("node:path"),
    ]);
    const root = options.root ?? (await findRoot(process.cwd()));
    const dir = path.join(root, ".ui-review");
    await mkdir(dir, { recursive: true });
    // Keep the request out of git without asking the consumer to edit .gitignore
    await writeFile(path.join(dir, ".gitignore"), "*\n", { flag: "wx" }).catch(() => {});
    await writeFile(path.join(root, OUTPUT_PATH), body, "utf8");
    return Response.json({ path: OUTPUT_PATH });
  };
}

/** Default-configured handler, ready to re-export as a route's POST. */
export const POST: (request: Request) => Promise<Response> = createUiReviewHandler();

function hostnameOf(host: string): string {
  const trimmed = host.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end === -1 ? trimmed : trimmed.slice(1, end);
  }
  const colon = trimmed.lastIndexOf(":");
  return colon === -1 ? trimmed : trimmed.slice(0, colon);
}

function isAllowedHost(host: string, allowedHosts?: readonly string[]): boolean {
  const hostname = hostnameOf(host);
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    hostname === "::1"
  ) {
    return true;
  }
  return (allowedHosts ?? []).some((allowed) => allowed.toLowerCase() === hostname);
}

function originMatchesHost(origin: string, host: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    // Compare against the Host header, not request.url: how the server
    // reconstructs the URL varies, the header is what the browser sent.
    return url.host.toLowerCase() === host.trim().toLowerCase();
  } catch {
    return false;
  }
}

/** Read the body counting bytes; null when it exceeds the limit. */
async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

/** Search upward for `.git` (directory or worktree file); fall back to the start. */
async function findRoot(start: string): Promise<string> {
  const [{ stat }, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  let dir = path.resolve(start);
  for (;;) {
    try {
      await stat(path.join(dir, ".git"));
      return dir;
    } catch {
      const parent = path.dirname(dir);
      if (parent === dir) return path.resolve(start);
      dir = parent;
    }
  }
}
