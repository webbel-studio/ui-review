import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveLang } from "./messages.js";
import { shouldShow } from "./UiReviewMount.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("shouldShow", () => {
  it("explicit enabled wins over webdriver", () => {
    vi.stubGlobal("navigator", { webdriver: true, language: "en-US" });
    expect(shouldShow(true)).toBe(true);
    expect(shouldShow(false)).toBe(false);
  });

  it("hides in automated browsers by default", () => {
    vi.stubGlobal("navigator", { webdriver: true, language: "en-US" });
    expect(shouldShow()).toBe(false);
    vi.stubGlobal("navigator", { webdriver: false, language: "en-US" });
    expect(shouldShow()).toBe(true);
  });
});

describe("resolveLang", () => {
  it("explicit lang wins", () => {
    vi.stubGlobal("navigator", { webdriver: false, language: "ja-JP" });
    expect(resolveLang("en")).toBe("en");
    expect(resolveLang("ja")).toBe("ja");
  });

  it("defaults from the browser language", () => {
    vi.stubGlobal("navigator", { webdriver: false, language: "ja-JP" });
    expect(resolveLang()).toBe("ja");
    vi.stubGlobal("navigator", { webdriver: false, language: "en-US" });
    expect(resolveLang()).toBe("en");
    vi.stubGlobal("navigator", { webdriver: false, language: "hu-HU" });
    expect(resolveLang()).toBe("en");
  });
});
