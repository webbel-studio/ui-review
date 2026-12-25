"use client";

import { useEffect, useState } from "react";
import { EDITED, VARIANT_ATTR } from "./constants.js";
import type { Messages } from "./messages.js";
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
  /** Current option renders nothing (shown as a line at the marker) */
  empty: boolean;
}

/** 案を切り替えられる箇所の位置。<Variant> の印（data-uir-variant）から求める */
export function variantArea(id: string): Area | null {
  const marker = document.querySelector(`[${VARIANT_ATTR}="${CSS.escape(id)}"]`);
  if (!marker) return null;
  const range = document.createRange();
  range.selectNodeContents(marker);
  const r = range.getBoundingClientRect();
  if (r.width > 0 || r.height > 0) {
    return { id, top: r.top, left: r.left, width: r.width, height: r.height, empty: false };
  }
  // Empty option: draw a line between the neighbouring elements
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

/** Outlines and switch buttons over variant spots while editing. */
export function VariantOverlays({
  state,
  variants,
  highlight,
  t,
}: {
  state: ReviewState;
  variants: VariantEntry[];
  /** Variant hovered in the panel list */
  highlight: string | null;
  t: Messages;
}) {
  const [areas, setAreas] = useState<Area[]>([]);

  // Follow scroll/layout (few variants, so measuring every frame is cheap)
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
            className={`uir-variant-area${a.empty ? " is-empty" : ""}${highlight === a.id ? " is-hot" : ""}`}
            style={{
              top: a.top - 3,
              left: a.left - 3,
              width: a.width + 6,
              height: a.empty ? 0 : a.height + 6,
            }}
          >
            <div className={`uir-variant-badge${labelAbove ? "" : " is-inside"}`}>
              <code title={entry.description}>{entry.id}</code>
              {a.empty && <small>{t.hiddenInVariant}</small>}
              {variantChoices(state, entry).map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={o === chosen}
                  className={o === chosen ? "is-on" : ""}
                  onClick={() => reviewStore.selectVariant(entry.id, o)}
                >
                  {o === EDITED ? t.edited : o}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
