"use client";

import { useEffect, useState } from "react";
import {
  type ReviewState,
  reviewStore,
  selectedOption,
  type VariantEntry,
  variantChoices,
} from "./store.js";

interface Area {
  id: string;
  top: number;
  left: number;
  width: number;
  height: number;
  /** 今の案が何も出していない（印の位置だけを線で示す） */
  empty: boolean;
}

/** 案を切り替えられる箇所の位置。<Variant> の印（data-kur-variant）から求める */
export function variantArea(id: string): Area | null {
  const marker = document.querySelector(`[data-kur-variant="${CSS.escape(id)}"]`);
  if (!marker) return null;
  const range = document.createRange();
  range.selectNodeContents(marker);
  const r = range.getBoundingClientRect();
  if (r.width > 0 || r.height > 0) {
    return { id, top: r.top, left: r.left, width: r.width, height: r.height, empty: false };
  }
  // 何も出していない案：前後の要素の間に線を引く
  const prev = previousBox(marker);
  const next = nextBox(marker);
  const parent = marker.parentElement?.getBoundingClientRect();
  const top = prev ? prev.bottom : next ? next.top : (parent?.top ?? 0);
  const left = parent?.left ?? 0;
  const width = parent?.width ?? 0;
  return { id, top, left, width, height: 0, empty: true };
}

function previousBox(el: Element): DOMRect | null {
  for (let n = el.previousElementSibling; n; n = n.previousElementSibling) {
    const r = n.getBoundingClientRect();
    if (r.height > 0) return r;
  }
  return null;
}

function nextBox(el: Element): DOMRect | null {
  for (let n = el.nextElementSibling; n; n = n.nextElementSibling) {
    const r = n.getBoundingClientRect();
    if (r.height > 0) return r;
  }
  return null;
}

/** 編集モードのあいだ、切り替えられる箇所に枠と切り替えボタンを重ねる */
export function VariantOverlays({
  state,
  variants,
  highlight,
}: {
  state: ReviewState;
  variants: VariantEntry[];
  /** パネルの一覧でマウスが乗っている版 */
  highlight: string | null;
}) {
  const [areas, setAreas] = useState<Area[]>([]);

  // スクロール・レイアウトの変化に追従する（版は数個なので毎フレーム測っても軽い）
  useEffect(() => {
    let frame = 0;
    let last = "";
    const tick = () => {
      const next = variants.map((v) => variantArea(v.id)).filter((a): a is Area => a !== null);
      const key = JSON.stringify(next);
      if (key !== last) {
        last = key;
        setAreas(next);
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [variants]);

  return (
    <>
      {areas.map((a) => {
        const entry = variants.find((v) => v.id === a.id);
        if (!entry) return null;
        const chosen = selectedOption(state, entry);
        const labelAbove = a.top > 40;
        return (
          <div
            key={a.id}
            className={`kur-variant-area${a.empty ? " is-empty" : ""}${highlight === a.id ? " is-hot" : ""}`}
            style={{
              top: a.top - 3,
              left: a.left - 3,
              width: a.width + 6,
              height: a.empty ? 0 : a.height + 6,
            }}
          >
            <div className={`kur-variant-badge${labelAbove ? "" : " is-inside"}`}>
              <code title={entry.description}>{entry.id}</code>
              {a.empty && <small>（この案では非表示）</small>}
              {variantChoices(state, entry).map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={o === chosen}
                  className={o === chosen ? "is-on" : ""}
                  onClick={() => reviewStore.selectVariant(entry.id, o)}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
