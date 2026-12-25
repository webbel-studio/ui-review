"use client";

import { type ComponentType, useEffect, useState } from "react";

/**
 * UI レビューパネルの入口。開発サーバーでだけパネルを遅延読み込みする。
 * 本番ビルドでは NODE_ENV の分岐で中身ごと消え、パネルのコードは配信されない。
 */
export function UiReviewMount() {
  const [Panel, setPanel] = useState<ComponentType | null>(null);

  useEffect(() => {
    let alive = true;
    // 条件を if の中に書く（早期 return だとバンドラが import() を消さず、本番にもチャンクが出る）
    if (
      process.env.NODE_ENV === "development" &&
      process.env.NEXT_PUBLIC_KNIT_UI_REVIEW !== "off"
    ) {
      import("./UiReviewPanel.js").then((m) => {
        if (alive) setPanel(() => m.UiReviewPanel);
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  return Panel ? <Panel /> : null;
}
