// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { componentChain, cssSelector, escapeAttrValue, hasOwnText, isTextOnly } from "./inspect.js";

function PostCard() {
  return null;
}
function PostList() {
  return null;
}

function element(html: string): Element {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild;
  if (!el) throw new Error("no element");
  return el;
}

describe("cssSelector", () => {
  it("escapes quotes and backslashes in data-testid", () => {
    const el = element("<p data-testid='weird\"quote'>x</p>");
    const selector = cssSelector(el);
    expect(selector).toBe('[data-testid="weird\\"quote"]');
    expect(document.querySelector(selector)).toBe(el);
  });

  it("escapes backslashes and newlines in attribute values", () => {
    expect(escapeAttrValue('a"b\\c\nd')).toBe('a\\"b\\\\c\\a d');
    const el = element('<p data-testid="a\\b">x</p>');
    expect(document.querySelector(cssSelector(el))).toBe(el);
  });

  it("prefers id, then test id, then tag/class with nth-of-type", () => {
    expect(cssSelector(element('<h1 id="title">x</h1>'))).toBe("#title");
    document.body.innerHTML = '<ul><li class="item">a</li><li class="item">b</li></ul>';
    const second = document.querySelectorAll("li")[1];
    if (!second) throw new Error("no li");
    expect(cssSelector(second)).toContain("li.item:nth-of-type(2)");
    expect(document.querySelector(cssSelector(second))).toBe(second);
  });

  it("ignores the panel's own uir- classes", () => {
    const el = element('<div class="uir-box real">x</div>');
    expect(cssSelector(el)).toContain("div.real");
  });
});

describe("componentChain", () => {
  it("returns an empty list when there is no React fiber", () => {
    expect(componentChain(element("<div>x</div>"))).toEqual([]);
  });

  it("does not throw on a malformed fiber", () => {
    const el = element("<div>x</div>") as unknown as Record<string, unknown>;
    el["__reactFiber$test"] = {
      type: 42,
      return: { type: null, return: "junk", _debugInfo: "no" },
    };
    expect(() => componentChain(el as unknown as Element)).not.toThrow();
  });

  it("collects component names and skips internals", () => {
    const el = element("<div>x</div>") as unknown as Record<string, unknown>;
    el["__reactFiber$test"] = {
      type: PostCard,
      _debugInfo: [{ name: "ServerTitle" }],
      return: { type: PostList, return: { type: { displayName: "Suspense" }, return: null } },
    };
    expect(componentChain(el as unknown as Element)).toEqual([
      "PostCard",
      "ServerTitle",
      "PostList",
    ]);
  });
});

describe("text-only detection (mixed-content editing guard)", () => {
  it("text-only elements are editable", () => {
    expect(isTextOnly(element("<h1>Hello</h1>"))).toBe(true);
    expect(isTextOnly(element("<p>one <br> two</p>"))).toBe(false);
  });

  it("mixed content is not editable but has own text", () => {
    const el = element("<p>Mixed <strong>emphasis</strong> here</p>");
    expect(hasOwnText(el)).toBe(true);
    expect(isTextOnly(el)).toBe(false);
  });

  it("empty and element-only content is not editable", () => {
    expect(isTextOnly(element("<p>   </p>"))).toBe(false);
    expect(isTextOnly(element("<div><span>x</span></div>"))).toBe(false);
  });
});
