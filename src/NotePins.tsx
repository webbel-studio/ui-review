"use client";

import { useEffect, useState } from "react";
import type { NoteChange } from "./store.js";

interface Pin {
  id: string;
  top: number;
  left: number;
  number: number;
  note: string;
}

/**
 * 指示を付けた要素に、番号付きのピンを重ねる。押すと onOpen で指示を開く。
 * 要素は findElement で探す（記録した要素、なければセレクタ）
 */
export function NotePins({
  notes,
  findElement,
  onOpen,
  active,
}: {
  notes: NoteChange[];
  findElement: (c: NoteChange) => Element | null;
  onOpen: (c: NoteChange) => void;
  /** いま開いている指示 */
  active: string | null;
}) {
  const [pins, setPins] = useState<Pin[]>([]);

  // スクロール・レイアウトの変化に追従する
  useEffect(() => {
    let frame = 0;
    let last = "";
    const tick = () => {
      const next: Pin[] = [];
      notes.forEach((c, i) => {
        const el = findElement(c);
        if (!el?.isConnected) return;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        next.push({
          id: c.id,
          number: i + 1,
          note: c.note,
          // 横に広い要素（見出しなど）でも文字の近くに出るよう、左上に置く
          top: Math.max(4, r.top - 10),
          left: Math.max(4, r.left - 12),
        });
      });
      const key = JSON.stringify(next);
      if (key !== last) {
        last = key;
        setPins(next);
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [notes, findElement]);

  return (
    <>
      {pins.map((p) => {
        const c = notes.find((n) => n.id === p.id);
        if (!c) return null;
        return (
          <button
            key={p.id}
            type="button"
            className={`kur-pin${active === p.id ? " is-active" : ""}`}
            style={{ top: p.top, left: p.left }}
            title={p.note}
            onClick={() => onOpen(c)}
          >
            {p.number}
          </button>
        );
      })}
    </>
  );
}
