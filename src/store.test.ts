import { describe, expect, it } from "vitest";
import { buildPrompt, EDITED, renderedOption, variantChoices } from "./store.js";

const base = { url: "/ja", selector: "h1", components: ["PostCard", "PostList"] };

describe("buildPrompt", () => {
  it("文言の変更・指示・比較の結果を依頼文にする", () => {
    const md = buildPrompt({
      changes: [
        { ...base, kind: "text", id: "a", before: "返信する", after: "コメントする" },
        { ...base, kind: "note", id: "b", text: "投稿する", note: "主色にする" },
      ],
      variants: [{ id: "post-card-header", options: ["before", "after"] }],
      selection: { "post-card-header": "after" },
    });
    expect(md).toContain("「返信する」→「コメントする」");
    expect(md).toContain("`PostCard` › `PostList`");
    expect(md).toContain("- 主色にする");
    expect(md).toContain("`post-card-header`: **after** を採用");
  });

  it("スタイルの変更を、クラスと変更前後の値つきで書く", () => {
    const md = buildPrompt({
      changes: [
        {
          ...base,
          kind: "style",
          id: "s",
          text: "投稿する",
          classes: "btn btn-primary",
          scope: "class",
          viewportWidth: 1280,
          props: {
            color: { before: "rgb(0, 0, 0)", after: "var(--hx-accent)" },
            "font-size": { before: "14px", after: "16px" },
          },
        },
      ],
      variants: [],
      selection: {},
    });
    expect(md).toContain("## スタイルの変更");
    expect(md).toContain("同じクラスの要素すべて・画面幅 1280px");
    expect(md).toContain("クラス: `btn btn-primary`");
    expect(md).toContain("`color`: `rgb(0, 0, 0)` → `var(--hx-accent)`");
    expect(md).toContain("`font-size`: `14px` → `16px`");
  });

  it("版の中で試した変更があれば「編集後」を選べ、元にした案を描き、依頼文に反映を頼む", () => {
    const entry = { id: "title", options: ["after", "before"] };
    const s = {
      changes: [
        {
          ...base,
          kind: "text" as const,
          id: "t",
          before: "見出し",
          after: "新しい見出し",
          variant: { id: "title", option: "after" },
        },
      ],
      variants: [entry],
      selection: { title: EDITED },
    };
    expect(variantChoices(s, entry)).toEqual(["after", "before", EDITED]);
    expect(renderedOption(s, entry)).toBe("after");
    const md = buildPrompt(s);
    expect(md).toContain("比較 `title` の「after」案の中");
    expect(md).toContain("**after** を採用し、その中で画面で試した変更");
    expect(buildPrompt({ ...s, selection: { title: "before" } })).toContain(
      "**before** を採用（この版の中で試した変更は採用しない）",
    );
    expect(variantChoices({ ...s, changes: [] }, entry)).toEqual(["after", "before"]);
  });

  it("選ばれていない版は最初の案を採用とする", () => {
    const md = buildPrompt({
      changes: [],
      variants: [{ id: "x", options: ["old", "new"] }],
      selection: { x: "removed" },
    });
    expect(md).toContain("`x`: **old** を採用");
  });

  it("変更がなければそう書く", () => {
    expect(buildPrompt({ changes: [], variants: [], selection: {} })).toContain("変更はありません");
  });
});
