/**
 * Trial style changes on screen only (inline style overrides; files are
 * never touched). Labels live in messages.ts so they can be localized.
 */

import { CLASS_PREFIX, CSS_VAR_PREFIX } from "./constants.js";
import type { StyleGroupKey, StylePropKey } from "./messages.js";

export type StyleScope = "element" | "class";

export type StyleControl =
  { kind: "color" } | { kind: "length" } | { kind: "choice"; options: string[] } | { kind: "text" };

export interface StyleProp {
  prop: StylePropKey;
  control: StyleControl;
}

export interface StyleGroup {
  label: StyleGroupKey;
  props: StyleProp[];
}

const ALIGN = ["normal", "flex-start", "center", "flex-end", "stretch", "baseline"];
const JUSTIFY = ["normal", "flex-start", "center", "flex-end", "space-between", "space-around"];

export const STYLE_GROUPS: StyleGroup[] = [
  {
    label: "color",
    props: [
      { prop: "color", control: { kind: "color" } },
      { prop: "background-color", control: { kind: "color" } },
      { prop: "border-color", control: { kind: "color" } },
    ],
  },
  {
    label: "text",
    props: [
      { prop: "font-size", control: { kind: "length" } },
      {
        prop: "font-weight",
        control: { kind: "choice", options: ["300", "400", "500", "600", "700", "800"] },
      },
      { prop: "line-height", control: { kind: "length" } },
      {
        prop: "text-align",
        control: { kind: "choice", options: ["left", "center", "right", "justify"] },
      },
    ],
  },
  {
    label: "spacing",
    props: [
      { prop: "padding", control: { kind: "text" } },
      { prop: "margin", control: { kind: "text" } },
      { prop: "width", control: { kind: "length" } },
      { prop: "height", control: { kind: "length" } },
      { prop: "border-radius", control: { kind: "length" } },
    ],
  },
  {
    label: "layout",
    props: [
      {
        prop: "display",
        control: { kind: "choice", options: ["block", "inline-block", "flex", "grid", "inline"] },
      },
      {
        prop: "flex-direction",
        control: { kind: "choice", options: ["row", "column"] },
      },
      { prop: "align-items", control: { kind: "choice", options: ALIGN } },
      {
        prop: "justify-content",
        control: { kind: "choice", options: JUSTIFY },
      },
      { prop: "gap", control: { kind: "length" } },
    ],
  },
];

/** Selector for every element sharing the picked element's classes (null when classless) */
export function classSelector(el: Element): string | null {
  const classes = [...el.classList].filter((c) => !c.startsWith(CLASS_PREFIX));
  if (classes.length === 0) return null;
  return `${el.tagName.toLowerCase()}${classes.map((c) => `.${CSS.escape(c)}`).join("")}`;
}

/** Elements a change applies to */
export function styleTargets(el: Element, scope: StyleScope): HTMLElement[] {
  const sel = scope === "class" ? classSelector(el) : null;
  if (!sel) return el instanceof HTMLElement ? [el] : [];
  try {
    return [...document.querySelectorAll<HTMLElement>(sel)];
  } catch {
    return el instanceof HTMLElement ? [el] : [];
  }
}

/** style attribute before overriding, restored on undo */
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
 * Remove only the trialled styles (values React re-rendered stay).
 * Panel values are !important, so only those still present are removed and
 * restored to whatever the original style attribute held.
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

/** Value before overriding (computed). Temporarily removed to read while overridden. */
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

/** Color CSS variables in the site's CSS (defined on :root / html / theme classes) */
export function colorTokens(): ColorToken[] {
  const names = new Set<string>();
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // cross-origin CSS is unreadable
    }
    collectVarNames(rules, names);
  }
  const root = getComputedStyle(document.documentElement);
  const tokens: ColorToken[] = [];
  for (const name of names) {
    if (name.startsWith(CSS_VAR_PREFIX)) continue;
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
  // HSL-component-only variables like "0 0% 100%" become colors when wrapped in hsl()
  return CSS.supports("color", value) && !/^-?\d/.test(value);
}

/** Convert a color to #rrggbb for <input type="color"> (alpha dropped) */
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

/** Step a numeric value like "16px" with arrow keys. Non-numeric values pass through. */
export function stepLength(value: string, delta: number): string {
  const m = value.trim().match(/^(-?\d*\.?\d+)([a-z%]*)$/i);
  if (!m) return value;
  const n = Number(m[1]) + delta;
  const unit = m[2] || "px";
  return `${Math.round(n * 100) / 100}${unit}`;
}
