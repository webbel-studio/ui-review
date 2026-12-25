"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Messages } from "./messages.js";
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
  t: Messages;
  /** Already-trialled change (when reopened) */
  existing?: StyleChange;
  onChange: (edit: StyleEdit) => void;
  onClose: () => void;
  /** Target element position (for the outline; reported every change as it moves) */
  onRect?: (rect: DOMRect) => void;
}

/** Style trial window for the picked element. Applies on every change and reports via onChange. */
export function StyleEditor({ el, label, t, existing, onChange, onClose, onRect }: Props) {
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

  // Re-apply and report whenever values or scope change
  // biome-ignore lint/correctness/useExhaustiveDependencies: onChange is recreated by the parent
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
    beforeOf(prop); // read the pre-override value first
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
  const width = Math.min(320, window.innerWidth - 16);
  const left =
    rect.right + 12 + width < window.innerWidth - 360
      ? rect.right + 12
      : Math.max(8, rect.left - width - 12);
  // The editor can be up to 640px tall (see .uir-style max-height); clamp
  // against that real height so the footer stays inside the viewport, and
  // keep 56px clear at the bottom so the footer checkbox does not sit
  // under the Next.js dev tools badge in the bottom-left corner.
  const maxHeight = Math.min(640, window.innerHeight - 64);
  const top = Math.max(8, Math.min(rect.top, window.innerHeight - maxHeight - 56));

  return (
    <div className="uir-style" style={{ top, left, width }}>
      <header className="uir-head">
        <small title={t.styleHintTitle}>
          <code>{label}</code>
          {t.styleOfSuffix}
        </small>
        <button type="button" className="uir-icon" onClick={onClose} title={t.closeEsc}>
          ×
        </button>
      </header>

      {STYLE_GROUPS.map((g) => (
        <fieldset key={g.label} className="uir-group">
          <legend>{t.styleGroups[g.label]}</legend>
          {g.props.map((p) => (
            <Row
              key={p.prop}
              prop={p}
              t={t}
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

      <footer className="uir-style-foot">
        <label className="uir-check">
          <input
            type="checkbox"
            checked={scope === "class"}
            disabled={sameClass === 0}
            onChange={(e) => changeScope(e.target.checked ? "class" : "element")}
          />
          {t.sameClassAll(sameClass)}
        </label>
        <button type="button" className="uir-ghost" onClick={resetAll}>
          {t.resetAll}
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
  t,
  value,
  placeholder,
  changed,
  tokens,
  onChange,
  onReset,
}: {
  prop: StyleProp;
  t: Messages;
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
    <div className={`uir-row${changed ? " is-changed" : ""}`}>
      <span className="uir-row-label" title={prop.prop}>
        {t.styleProps[prop.prop]}
      </span>
      <div className="uir-row-control">
        {c.kind === "color" && (
          <>
            <input
              type="color"
              className="uir-swatch"
              value={toHex(resolveVar(shown))}
              onChange={(e) => onChange(e.target.value)}
              aria-label={t.styleProps[prop.prop]}
            />
            <input
              className="uir-input"
              value={value}
              placeholder={placeholder}
              onChange={(e) => onChange(e.target.value)}
            />
            {tokens.length > 0 && (
              <select
                className="uir-select uir-token"
                value=""
                onChange={(e) => e.target.value && onChange(`var(${e.target.value})`)}
                title={t.varTitle}
              >
                <option value="">{t.varOption}</option>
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
            className="uir-input"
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
            <div className="uir-seg">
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
              className="uir-select"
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
        className="uir-icon uir-row-reset"
        onClick={onReset}
        disabled={!changed}
        title={t.resetPropTitle}
      >
        ↺
      </button>
    </div>
  );
}

/** Resolve var(--x) to its current value (for the color swatch) */
function resolveVar(value: string): string {
  const m = value.match(/^var\((--[^),\s]+)/);
  if (!m?.[1]) return value;
  return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || value;
}
