"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { StyleChange } from "./store.js";
import {
  applyStyle,
  classSelector,
  colorTokens,
  computedBefore,
  restoreStyle,
  STYLE_GROUPS,
  type StyleProp,
  type StyleScope,
  stepLength,
  styleTargets,
  toHex,
} from "./styleEdit.js";

export interface StyleEdit {
  scope: StyleScope;
  props: StyleChange["props"];
}

interface Props {
  el: HTMLElement;
  label: string;
  /** すでに試した変更（開き直したとき） */
  existing?: StyleChange;
  onChange: (edit: StyleEdit) => void;
  onClose: () => void;
  /** 対象の要素の位置（枠を描くため。スタイルを変えると動くので毎回知らせる） */
  onRect?: (rect: DOMRect) => void;
}

/** 選んだ要素のスタイルを試す窓。値を変えるたびに画面へ当て、onChange で変更の一覧を返す */
export function StyleEditor({ el, label, existing, onChange, onClose, onRect }: Props) {
  const [scope, setScope] = useState<StyleScope>(existing?.scope ?? "element");
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(existing?.props ?? {}).map(([k, v]) => [k, v.after])),
  );
  const befores = useRef<Record<string, string>>(
    Object.fromEntries(Object.entries(existing?.props ?? {}).map(([k, v]) => [k, v.before])),
  );
  const tokens = useMemo(() => colorTokens(), []);
  const sameClass = useMemo(() => {
    const sel = classSelector(el);
    return sel ? document.querySelectorAll(sel).length : 0;
  }, [el]);

  const beforeOf = (prop: string) => {
    if (!(prop in befores.current)) befores.current[prop] = computedBefore(el, prop);
    return befores.current[prop] ?? "";
  };

  // 値か範囲が変わったら画面に当て直し、変更の一覧を返す
  // biome-ignore lint/correctness/useExhaustiveDependencies: onChange は親が毎回作り直すので含めない
  useEffect(() => {
    const targets = styleTargets(el, scope);
    for (const [prop, value] of Object.entries(values)) applyStyle(targets, prop, value);
    const props: StyleChange["props"] = {};
    for (const [prop, after] of Object.entries(values)) {
      const before = beforeOf(prop);
      if (after && after !== before) props[prop] = { before, after };
    }
    onChange({ scope, props });
    onRect?.(el.getBoundingClientRect());
  }, [el, scope, values]);

  const setValue = (prop: string, value: string) => {
    beforeOf(prop); // 上書きする前の値を先に読む
    setValues((v) => ({ ...v, [prop]: value }));
  };

  const reset = (prop: string) => {
    applyStyle(styleTargets(el, scope), prop, null);
    setValues((v) => {
      const { [prop]: _, ...rest } = v;
      return rest;
    });
  };

  const changeScope = (next: StyleScope) => {
    restoreStyle(styleTargets(el, scope));
    setScope(next);
  };

  const resetAll = () => {
    restoreStyle(styleTargets(el, scope));
    setValues({});
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const rect = el.getBoundingClientRect();
  const width = 320;
  const left =
    rect.right + 12 + width < window.innerWidth - 360
      ? rect.right + 12
      : Math.max(8, rect.left - width - 12);
  const top = Math.min(Math.max(8, rect.top), window.innerHeight - 420);

  return (
    <div className="kur-style" style={{ top, left, width }}>
      <header className="kur-head">
        <small title="数値は ↑↓ で 1、Shift で 10 ずつ。Esc で閉じる">
          <code>{label}</code> のスタイル
        </small>
        <button type="button" className="kur-icon" onClick={onClose} title="閉じる（Esc）">
          ×
        </button>
      </header>

      {STYLE_GROUPS.map((g) => (
        <fieldset key={g.label} className="kur-group">
          <legend>{g.label}</legend>
          {g.props.map((p) => (
            <Row
              key={p.prop}
              prop={p}
              value={values[p.prop] ?? ""}
              placeholder={values[p.prop] === undefined ? currentValue(el, p.prop) : ""}
              changed={values[p.prop] !== undefined}
              tokens={tokens}
              onChange={(v) => setValue(p.prop, v)}
              onReset={() => reset(p.prop)}
            />
          ))}
        </fieldset>
      ))}

      <footer className="kur-style-foot">
        <label className="kur-check">
          <input
            type="checkbox"
            checked={scope === "class"}
            disabled={sameClass === 0}
            onChange={(e) => changeScope(e.target.checked ? "class" : "element")}
          />
          同じクラスの要素すべて{sameClass > 0 && `（${sameClass} 個）`}
        </label>
        <button type="button" className="kur-ghost" onClick={resetAll}>
          すべて戻す
        </button>
      </footer>
    </div>
  );
}

function currentValue(el: HTMLElement, prop: string) {
  return getComputedStyle(el).getPropertyValue(prop).trim();
}

function Row({
  prop,
  value,
  placeholder,
  changed,
  tokens,
  onChange,
  onReset,
}: {
  prop: StyleProp;
  value: string;
  placeholder: string;
  changed: boolean;
  tokens: { name: string; value: string }[];
  onChange: (v: string) => void;
  onReset: () => void;
}) {
  const shown = value || placeholder;
  const c = prop.control;
  return (
    <div className={`kur-row${changed ? " is-changed" : ""}`}>
      <span className="kur-row-label" title={prop.prop}>
        {prop.label}
      </span>
      <div className="kur-row-control">
        {c.kind === "color" && (
          <>
            <input
              type="color"
              className="kur-swatch"
              value={toHex(resolveVar(shown))}
              onChange={(e) => onChange(e.target.value)}
              aria-label={prop.label}
            />
            <input
              className="kur-input"
              value={value}
              placeholder={placeholder}
              onChange={(e) => onChange(e.target.value)}
            />
            {tokens.length > 0 && (
              <select
                className="kur-select kur-token"
                value=""
                onChange={(e) => e.target.value && onChange(`var(${e.target.value})`)}
                title="サイトの色の変数から選ぶ"
              >
                <option value="">変数</option>
                {tokens.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
        {(c.kind === "length" || c.kind === "text") && (
          <input
            className="kur-input"
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              const base = value || placeholder;
              const step = (e.shiftKey ? 10 : e.altKey ? 0.1 : 1) * (e.key === "ArrowUp" ? 1 : -1);
              const next = stepLength(base, step);
              if (next !== base) {
                e.preventDefault();
                onChange(next);
              }
            }}
          />
        )}
        {c.kind === "choice" &&
          (c.options.length <= 4 ? (
            <div className="kur-seg">
              {c.options.map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={shown === o}
                  className={shown === o ? "is-on" : ""}
                  onClick={() => onChange(o)}
                >
                  {o}
                </button>
              ))}
            </div>
          ) : (
            <select
              className="kur-select"
              value={c.options.includes(shown) ? shown : ""}
              onChange={(e) => onChange(e.target.value)}
            >
              {!c.options.includes(shown) && <option value="">{shown}</option>}
              {c.options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ))}
      </div>
      <button
        type="button"
        className="kur-icon kur-row-reset"
        onClick={onReset}
        disabled={!changed}
        title="元に戻す"
      >
        ↺
      </button>
    </div>
  );
}

/** var(--x) を今の値にする（色の見本に使う） */
function resolveVar(value: string): string {
  const m = value.match(/^var\((--[^),\s]+)/);
  if (!m?.[1]) return value;
  return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || value;
}
