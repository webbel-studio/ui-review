/** 要素のスタイルを画面の上だけで試す（インラインの style で上書きする。ファイルは書き換えない） */

export type StyleScope = "element" | "class";

export type StyleControl =
  | { kind: "color" }
  | { kind: "length" }
  | { kind: "choice"; options: string[] }
  | { kind: "text" };

export interface StyleProp {
  prop: string;
  label: string;
  control: StyleControl;
}

export interface StyleGroup {
  label: string;
  props: StyleProp[];
}

const ALIGN = ["normal", "flex-start", "center", "flex-end", "stretch", "baseline"];
const JUSTIFY = ["normal", "flex-start", "center", "flex-end", "space-between", "space-around"];

export const STYLE_GROUPS: StyleGroup[] = [
  {
    label: "色",
    props: [
      { prop: "color", label: "文字", control: { kind: "color" } },
      { prop: "background-color", label: "背景", control: { kind: "color" } },
      { prop: "border-color", label: "枠線", control: { kind: "color" } },
    ],
  },
  {
    label: "文字",
    props: [
      { prop: "font-size", label: "大きさ", control: { kind: "length" } },
      {
        prop: "font-weight",
        label: "太さ",
        control: { kind: "choice", options: ["300", "400", "500", "600", "700", "800"] },
      },
      { prop: "line-height", label: "行の高さ", control: { kind: "length" } },
      {
        prop: "text-align",
        label: "揃え",
        control: { kind: "choice", options: ["left", "center", "right", "justify"] },
      },
    ],
  },
  {
    label: "余白・大きさ",
    props: [
      { prop: "padding", label: "内側", control: { kind: "text" } },
      { prop: "margin", label: "外側", control: { kind: "text" } },
      { prop: "width", label: "幅", control: { kind: "length" } },
      { prop: "height", label: "高さ", control: { kind: "length" } },
      { prop: "border-radius", label: "角の丸み", control: { kind: "length" } },
    ],
  },
  {
    label: "並び",
    props: [
      {
        prop: "display",
        label: "表示",
        control: { kind: "choice", options: ["block", "inline-block", "flex", "grid", "inline"] },
      },
      {
        prop: "flex-direction",
        label: "向き",
        control: { kind: "choice", options: ["row", "column"] },
      },
      { prop: "align-items", label: "縦揃え", control: { kind: "choice", options: ALIGN } },
      {
        prop: "justify-content",
        label: "横揃え",
        control: { kind: "choice", options: JUSTIFY },
      },
      { prop: "gap", label: "間隔", control: { kind: "length" } },
    ],
  },
];

/** 選んだ要素と同じクラスを持つ要素をまとめて指すセレクタ（クラスがなければ null） */
export function classSelector(el: Element): string | null {
  const classes = [...el.classList].filter((c) => !c.startsWith("kur-"));
  if (classes.length === 0) return null;
  return `${el.tagName.toLowerCase()}${classes.map((c) => `.${CSS.escape(c)}`).join("")}`;
}

/** 変更を当てる要素たち */
export function styleTargets(el: Element, scope: StyleScope): HTMLElement[] {
  const sel = scope === "class" ? classSelector(el) : null;
  if (!sel) return el instanceof HTMLElement ? [el] : [];
  try {
    return [...document.querySelectorAll<HTMLElement>(sel)];
  } catch {
    return el instanceof HTMLElement ? [el] : [];
  }
}

/** 上書きする前の style 属性。取り消すときに戻す */
const originalStyle = new WeakMap<HTMLElement, string | null>();

export function applyStyle(targets: HTMLElement[], prop: string, value: string | null) {
  for (const t of targets) {
    if (!originalStyle.has(t)) originalStyle.set(t, t.getAttribute("style"));
    if (value === null || value === "") t.style.removeProperty(prop);
    else t.style.setProperty(prop, value, "important");
  }
}

export function restoreStyle(targets: HTMLElement[]) {
  for (const t of targets) {
    if (!originalStyle.has(t)) continue;
    const original = originalStyle.get(t) ?? null;
    if (original === null) t.removeAttribute("style");
    else t.setAttribute("style", original);
    originalStyle.delete(t);
  }
}

/**
 * 試したスタイルだけを外す（React が描き直した値は残す）。
 * パネルが当てた値は !important なので、それが残っているものだけを外し、元の style 属性にあった値に戻す
 */
export function unapplyStyle(targets: HTMLElement[], props: Record<string, { after: string }>) {
  for (const t of targets) {
    const original = document.createElement("div");
    original.setAttribute("style", originalStyle.get(t) ?? "");
    for (const prop of Object.keys(props)) {
      if (t.style.getPropertyPriority(prop) !== "important") continue;
      t.style.removeProperty(prop);
      const before = original.style.getPropertyValue(prop);
      if (before) t.style.setProperty(prop, before, original.style.getPropertyPriority(prop));
    }
  }
}

/** 上書きの前の値（計算済みの値）。上書き中なら、一度外して読む */
export function computedBefore(el: HTMLElement, prop: string): string {
  const inline = el.style.getPropertyValue(prop);
  const priority = el.style.getPropertyPriority(prop);
  if (inline) el.style.removeProperty(prop);
  const value = getComputedStyle(el).getPropertyValue(prop).trim();
  if (inline) el.style.setProperty(prop, inline, priority);
  return value;
}

export interface ColorToken {
  name: string;
  value: string;
}

/** サイトの CSS にある、色の CSS 変数（:root や html・テーマのクラスで定義したもの） */
export function colorTokens(): ColorToken[] {
  const names = new Set<string>();
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // 別オリジンの CSS は読めない
    }
    collectVarNames(rules, names);
  }
  const root = getComputedStyle(document.documentElement);
  const tokens: ColorToken[] = [];
  for (const name of names) {
    if (name.startsWith("--kur-")) continue;
    const value = root.getPropertyValue(name).trim();
    if (value && isColor(value)) tokens.push({ name, value });
  }
  return tokens.sort((a, b) => a.name.localeCompare(b.name));
}

function collectVarNames(rules: CSSRuleList, names: Set<string>) {
  for (const rule of [...rules]) {
    if (rule instanceof CSSStyleRule) {
      if (!/(^|,)\s*(:root|html)\b/.test(rule.selectorText)) continue;
      for (const prop of [...rule.style]) if (prop.startsWith("--")) names.add(prop);
    } else if ("cssRules" in rule) {
      collectVarNames((rule as CSSGroupingRule).cssRules, names);
    }
  }
}

function isColor(value: string): boolean {
  // "0 0% 100%" のような HSL の部品だけの変数も、hsl() に包めば色になる
  return CSS.supports("color", value) && !/^-?\d/.test(value);
}

/** 色を <input type="color"> に渡せる #rrggbb にする（透明度は落とす） */
export function toHex(color: string): string {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return "#000000";
  ctx.fillStyle = "#000000";
  ctx.fillStyle = color;
  const v = ctx.fillStyle;
  if (v.startsWith("#")) return v;
  const m = v.match(/\d+(\.\d+)?/g);
  if (!m) return "#000000";
  return `#${m
    .slice(0, 3)
    .map((n) => Math.round(Number(n)).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** "16px" などの数値を矢印キーで増減する。数値で始まらない値はそのまま */
export function stepLength(value: string, delta: number): string {
  const m = value.trim().match(/^(-?\d*\.?\d+)([a-z%]*)$/i);
  if (!m) return value;
  const n = Number(m[1]) + delta;
  const unit = m[2] || "px";
  return `${Math.round(n * 100) / 100}${unit}`;
}
