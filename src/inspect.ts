/** 画面の要素から、AI が場所を探せる手がかり（セレクタ・コンポーネント名）を取り出す */

/** Next.js・React の内部の部品。手がかりにならないので省く */
const INTERNAL_COMPONENT =
  /^(InnerLayoutRouter|OuterLayoutRouter|LayoutRouter|RenderFromTemplateContext|ScrollAndFocusHandler|InnerScrollAndFocusHandler|RedirectBoundary|RedirectErrorBoundary|HTTPAccessFallbackBoundary|HTTPAccessFallbackErrorBoundary|LoadingBoundary|ErrorBoundary|ErrorBoundaryHandler|NotFoundBoundary|RootErrorBoundary|LinkComponent|Variant|Router|AppRouter|HotReload|ServerRoot|Root|ClientPageRoot|ClientSegmentRoot|SegmentViewNode|SegmentStateProvider|DevRootHTTPAccessFallbackBoundary|AppDevOverlay\w*|ReactDevOverlay|Suspense|Fragment)$/;

interface Fiber {
  type: unknown;
  return: Fiber | null;
  /** 開発ビルドで React が付ける、サーバーコンポーネントの情報 */
  _debugInfo?: Array<{ name?: unknown }> | null;
}

export function componentChain(el: Element, max = 4): string[] {
  const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
  let fiber = key ? ((el as unknown as Record<string, Fiber>)[key] ?? null) : null;
  const names: string[] = [];
  while (fiber && names.length < max) {
    const candidates = [typeName(fiber.type)];
    // サーバーコンポーネントはクライアントの木に残らないので、デバッグ情報から名前を拾う
    for (const info of [...(fiber._debugInfo ?? [])].reverse()) {
      if (typeof info?.name === "string") candidates.push(info.name);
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
  return names;
}

function typeName(type: unknown): string | null {
  if (typeof type === "function") {
    const t = type as { displayName?: string; name?: string };
    return t.displayName || t.name || null;
  }
  if (type && typeof type === "object") {
    // Context の Provider・Consumer は部品の名前ではない
    if ("_context" in type || "Provider" in type) return null;
    // memo・forwardRef
    const t = type as { displayName?: string; type?: unknown; render?: unknown };
    return t.displayName ?? typeName(t.type ?? t.render);
  }
  return null;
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
      parts.unshift(`[data-testid="${testId}"]`);
      break;
    }
    let part = node.tagName.toLowerCase();
    const cls = [...node.classList].find((c) => !c.startsWith("kur-"));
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

/** 直下に文字を持つ要素か（その場で書き換えられるか） */
export function hasOwnText(el: Element): boolean {
  return [...el.childNodes].some(
    (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
  );
}
