/** Clues for the AI to locate an element: a CSS selector and component names. */

import { CLASS_PREFIX } from "./constants.js";

/** Next.js / React internals. Not useful as clues, so they are skipped. */
const INTERNAL_COMPONENT =
  /^(InnerLayoutRouter|OuterLayoutRouter|LayoutRouter|RenderFromTemplateContext|ScrollAndFocusHandler|InnerScrollAndFocusHandler|RedirectBoundary|RedirectErrorBoundary|HTTPAccessFallbackBoundary|HTTPAccessFallbackErrorBoundary|LoadingBoundary|ErrorBoundary|ErrorBoundaryHandler|NotFoundBoundary|RootErrorBoundary|LinkComponent|Variant|Router|AppRouter|HotReload|ServerRoot|Root|ClientPageRoot|ClientSegmentRoot|SegmentViewNode|SegmentStateProvider|DevRootHTTPAccessFallbackBoundary|AppDevOverlay\w*|ReactDevOverlay|Suspense|Fragment)$/;

interface Fiber {
  type: unknown;
  return: Fiber | null;
  /** Server component info React attaches in development builds */
  _debugInfo?: Array<{ name?: unknown }> | null;
}

/**
 * Component names around an element, innermost first, read from React's
 * internal fiber. If that internal shape ever changes this returns what it
 * could read (possibly nothing) instead of throwing; the selector and text
 * still locate the spot.
 */
export function componentChain(el: Element, max = 4): string[] {
  const names: string[] = [];
  try {
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    let fiber = key ? ((el as unknown as Record<string, Fiber>)[key] ?? null) : null;
    while (fiber && names.length < max) {
      const candidates = [typeName(fiber.type)];
      // Server components do not stay in the client tree; pick names from debug info
      if (Array.isArray(fiber._debugInfo)) {
        for (const info of [...fiber._debugInfo].reverse()) {
          if (typeof info?.name === "string") candidates.push(info.name);
        }
      }
      for (const name of candidates) {
        if (names.length >= max) break;
        if (
          name &&
          /^[A-Z][A-Za-z0-9]/.test(name) &&
          !INTERNAL_COMPONENT.test(name) &&
          names.at(-1) !== name
        ) {
          names.push(name);
        }
      }
      fiber = fiber.return;
    }
  } catch {
    // Fall through with whatever was collected
  }
  return names;
}

function typeName(type: unknown): string | null {
  if (typeof type === "function") {
    const t = type as { displayName?: string; name?: string };
    return t.displayName || t.name || null;
  }
  if (type && typeof type === "object") {
    // Context providers/consumers are not component names
    if ("_context" in type || "Provider" in type) return null;
    // memo / forwardRef
    const t = type as { displayName?: string; type?: unknown; render?: unknown };
    return t.displayName ?? typeName(t.type ?? t.render);
  }
  return null;
}

/** Escape a value for use inside a quoted CSS attribute selector. */
export function escapeAttrValue(value: string): string {
  return value.replace(/["\\\n\r\f]/g, (ch) => {
    if (ch === '"' || ch === "\\") return `\\${ch}`;
    return `\\${ch.codePointAt(0)?.toString(16)} `;
  });
}

export function cssSelector(el: Element, maxDepth = 5): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.body && parts.length < maxDepth) {
    const testId = node.getAttribute("data-testid");
    if (node.id) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    if (testId) {
      parts.unshift(`[data-testid="${escapeAttrValue(testId)}"]`);
      break;
    }
    let part = node.tagName.toLowerCase();
    const cls = [...node.classList].find((c) => !c.startsWith(CLASS_PREFIX));
    if (cls) part += `.${CSS.escape(cls)}`;
    const parent: Element | null = node.parentElement;
    if (parent) {
      const same = [...parent.children].filter((c) => c.tagName === node?.tagName);
      if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
    }
    parts.unshift(part);
    node = parent;
  }
  return parts.join(" > ");
}

/** Whether the element has direct text children. */
export function hasOwnText(el: Element): boolean {
  return [...el.childNodes].some(
    (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
  );
}

/**
 * Whether the element contains only text (no child elements), so it can be
 * rewritten in place. Mixed content like `text <strong>bold</strong>` is not
 * editable: restoring textContent would drop the child elements, and
 * re-applying after reload would duplicate text. Those get an instruction
 * note instead.
 */
export function isTextOnly(el: Element): boolean {
  if (el.children.length > 0) return false;
  return (el.textContent ?? "").trim() !== "";
}
