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
 * Numbered pins over elements that have instructions. Clicking opens the
 * instruction via onOpen. Elements are found with findElement (the recorded
 * element, else by selector).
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
  /** Instruction currently open */
  active: string | null;
}) {
  const [pins, setPins] = useState<Pin[]>([]);

  // Follow scroll and layout changes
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
          // Top-left, so pins sit near the text even on wide elements (headings etc.)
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
            className={`uir-pin${active === p.id ? " is-active" : ""}`}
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
