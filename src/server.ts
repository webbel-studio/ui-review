import path from "node:path";

/** 書き出し先（リポジトリ直下からの相対パス） */
export const UI_REVIEW_OUTPUT = ".ui-review/request.md";

/**
 * パネルの「AI に渡す」を受け、依頼文を `.ui-review/request.md` に書き出す（開発サーバーだけ。本番では 404）。
 * Next.js の App Router なら `app/api/dev/ui-review/route.ts` で `export { handleUiReviewPost as POST }` とする。
 * @param repoRoot リポジトリのルート。省略時は dev サーバーの起動場所（apps/*）の 2 つ上
 */
export async function handleUiReviewPost(req: Request, repoRoot?: string): Promise<Response> {
  if (process.env.NODE_ENV !== "development") {
    return new Response("Not found", { status: 404 });
  }
  // ほかのサイトから書き込ませない
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) {
    return new Response("Forbidden", { status: 403 });
  }
  const body = await req.text();
  if (body.length > 200_000) return new Response("Too large", { status: 413 });

  // 本番のバンドル（Cloudflare Workers など）に fs を持ち込まないよう、使うときだけ読む
  const { mkdir, writeFile } = await import("node:fs/promises");
  const root = repoRoot ?? path.resolve(process.cwd(), "../..");
  const file = path.join(root, UI_REVIEW_OUTPUT);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body, "utf8");
  return Response.json({ path: UI_REVIEW_OUTPUT });
}
