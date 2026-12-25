"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { renderedOption, reviewStore } from "./store.js";

export interface VariantProps {
  /** 版の名前。UI レビューパネルと依頼文に出る（例："post-card-header"） */
  id: string;
  /** 案の名前 → 中身。最初の案が既定（例：{ before: <Old />, after: <New /> }） */
  options: Record<string, ReactNode>;
  /** 何を比べているか（パネルに出る） */
  description?: string;
}

/**
 * 1 箇所の UI を複数の案で切り替えて比べる（開発時だけ）。
 * どの案を出すかは UI レビューパネルで選ぶ。比べ終わったら AI に確定させ、この部品は消す
 * （残っているとテストが落ちる：`noVariantLeft.test.ts`）。
 */
export function Variant({ id, options, description }: VariantProps) {
  const names = Object.keys(options);
  const key = names.join("\u0000");

  // biome-ignore lint/correctness/useExhaustiveDependencies: 案の並びは key で比べる
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    return reviewStore.registerVariant({ id, options: names, description });
  }, [id, key, description]);

  const chosen = useSyncExternalStore(
    reviewStore.subscribe,
    () => renderedOption(reviewStore.get(), { id, options: names }),
    () => names[0] ?? "",
  );

  const content = options[chosen] ?? options[names[0] ?? ""] ?? null;
  // 開発時は、パネルが画面上の場所を見つけられるよう印を付ける（display: contents なので見た目は変わらない）
  if (process.env.NODE_ENV === "development") {
    return (
      <span data-kur-variant={id} style={{ display: "contents" }}>
        {content}
      </span>
    );
  }
  return <>{content}</>;
}
