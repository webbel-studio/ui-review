"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { VARIANT_ATTR } from "./constants.js";
import { renderedOption, reviewStore } from "./store.js";

export interface VariantProps {
  /** Variant name. Shown in the panel and the request (e.g. "post-card-header") */
  id: string;
  /** Option name → content. The first option is the default (e.g. { before: <Old />, after: <New /> }) */
  options: Record<string, ReactNode>;
  /** What is being compared (shown in the panel) */
  description?: string;
}

/**
 * Switch one spot of UI between several options to compare them (development
 * only). The option is picked in the UI review panel. When done comparing,
 * have the AI settle it and delete this component; leftovers are caught by
 * `npx @webbel/ui-review check`.
 *
 * In production the saved selection is ignored and the first option renders.
 */
export function Variant({ id, options, description }: VariantProps) {
  const names = Object.keys(options);
  const key = names.join("\u0000");

  // biome-ignore lint/correctness/useExhaustiveDependencies: option order is compared via key
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    return reviewStore.registerVariant({ id, options: names, description });
  }, [id, key, description]);

  const chosen = useSyncExternalStore(
    reviewStore.subscribe,
    () => renderedOption(reviewStore.get(), { id, options: names }),
    () => names[0] ?? "",
  );

  if (process.env.NODE_ENV !== "development") {
    return <>{options[names[0] ?? ""] ?? null}</>;
  }
  const content = options[chosen] ?? options[names[0] ?? ""] ?? null;
  // In development, mark the spot so the panel can find it (display: contents keeps layout)
  return (
    <span {...{ [VARIANT_ATTR]: id }} style={{ display: "contents" }}>
      {content}
    </span>
  );
}
