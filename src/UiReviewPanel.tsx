"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CLASS_PREFIX, EDITED, ROOT_ATTR, VARIANT_ATTR } from "./constants.js";
import { componentChain, cssSelector, isTextOnly } from "./inspect.js";
import { getMessages, type Lang, type Messages } from "./messages.js";
import { NotePins } from "./NotePins.js";
import { buildPrompt } from "./prompt.js";
import { StyleEditor } from "./StyleEditor.js";
import {
  type ElementInfo,
  type NoteChange,
  type ReviewChange,
  reviewStore,
  type StyleChange,
  selectedOption,
  variantChoices,
} from "./store.js";
import { applyStyle, restoreStyle, styleTargets, unapplyStyle } from "./styleEdit.js";
import { PANEL_CSS } from "./styles.js";
import { VariantOverlays } from "./VariantOverlays.js";

interface NoteDraft {
  el: Element;
  rect: DOMRect;
  text: string;
  /** The instruction being edited, when reopening one */
  edit?: NoteChange;
}

const elementIds = new WeakMap<Element, string>();
const elementsById = new Map<string, Element>();

function idFor(el: Element): string {
  let id = elementIds.get(el);
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    elementIds.set(el, id);
  }
  elementsById.set(id, el);
  return id;
}

function currentUrl() {
  return `${location.pathname}${location.search}`;
}

function inPanel(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`[${ROOT_ATTR}]`) !== null;
}

function isMac() {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
}

/**
 * Nearest HTML element at or above the target. Clicks on SVG icons land on
 * SVGElement, which is not an HTMLElement; without this they would slip past
 * edit mode and follow the surrounding link.
 */
function resolveHtmlElement(target: EventTarget | null): HTMLElement | null {
  let node = target instanceof Element ? target : null;
  while (node && !(node instanceof HTMLElement)) node = node.parentElement;
  return node;
}

export function UiReviewPanel({ lang, endpoint }: { lang: Lang; endpoint: string | false }) {
  const t = getMessages(lang);
  const state = useSyncExternalStore(reviewStore.subscribe, reviewStore.get, reviewStore.get);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [hover, setHover] = useState<{ rect: DOMRect; label: string } | null>(null);
  const [focusRect, setFocusRect] = useState<DOMRect | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);
  const [styleEl, setStyleEl] = useState<HTMLElement | null>(null);
  const [styleRect, setStyleRect] = useState<DOMRect | null>(null);
  const [hotVariant, setHotVariant] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const activeEdit = useRef<{ el: HTMLElement; startText: string } | null>(null);

  const showToast = useCallback((message: string, durationMs = 2600) => {
    setToast(message);
    window.setTimeout(
      () => setToast((current) => (current === message ? null : current)),
      durationMs,
    );
  }, []);

  /** Re-apply trial changes to the screen (variant changes only while "edited" is selected) */
  const reapplyChanges = useCallback((filter: (c: ReviewChange) => boolean) => {
    const { changes, selection } = reviewStore.get();
    for (const c of changes) {
      if (!filter(c)) continue;
      if (c.variant && selection[c.variant.id] !== EDITED) continue;
      if (c.url !== currentUrl()) continue;
      if (c.kind === "style") {
        const el = safeQuery(c.selector);
        if (!el) continue;
        const targets = styleTargets(el, c.scope);
        for (const [prop, v] of Object.entries(c.props)) applyStyle(targets, prop, v.after);
        elementsById.set(c.id, el);
        continue;
      }
      if (c.kind !== "text") continue;
      const el = safeQuery(c.selector);
      if (!el || !isTextOnly(el) || el.textContent?.trim() !== c.before.trim()) continue;
      replaceOwnText(el, c.after);
      elementIds.set(el, c.id);
      elementsById.set(c.id, el);
    }
  }, []);

  // Re-apply this screen's changes after a reload
  useEffect(() => {
    const timer = window.setTimeout(() => reapplyChanges(() => true), 300);
    return () => window.clearTimeout(timer);
  }, [reapplyChanges]);

  // When a variant option switches: re-apply trial changes for "edited", remove
  // them for other options (a rebuilt option loses them, a same-shaped one
  // keeps the DOM and would keep them, so both directions are made explicit)
  const variantKey = JSON.stringify(
    state.variants
      .filter((v) => state.changes.some((c) => c.variant?.id === v.id))
      .map((v) => [v.id, selectedOption(state, v)]),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: run only when the selection changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const { changes, selection } = reviewStore.get();
      reapplyChanges((c) => !!c.variant);
      for (const c of changes) {
        if (!c.variant || selection[c.variant.id] === EDITED || c.url !== currentUrl()) continue;
        const el = elementsById.get(c.id) ?? safeQuery(c.selector);
        if (!el?.isConnected) continue;
        if (c.kind === "text" && el.textContent?.trim() === c.after) replaceOwnText(el, c.before);
        if (c.kind === "style") unapplyStyle(styleTargets(el, c.scope), c.props);
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [variantKey]);

  // --- In-place rewriting (text-only elements; mixed content gets a note) ---

  const finishEdit = useCallback((commit: boolean) => {
    const current = activeEdit.current;
    if (!current) return;
    activeEdit.current = null;
    const { el, startText } = current;
    el.removeAttribute("contenteditable");
    el.classList.remove("uir-editing");
    const after = (el.textContent ?? "").trim();
    if (!commit) {
      el.textContent = startText;
      return;
    }
    if (after === startText.trim()) return;

    const id = idFor(el);
    const existing = reviewStore.get().changes.find((c) => c.id === id);
    const before = existing?.kind === "text" ? existing.before : startText.trim();
    if (after === before) {
      reviewStore.removeChange(id);
      return;
    }
    recordVisible({
      kind: "text",
      id,
      before,
      after,
      url: currentUrl(),
      selector: cssSelector(el),
      components: componentChain(el),
    });
  }, []);

  const startEdit = useCallback(
    (el: HTMLElement) => {
      finishEdit(true);
      activeEdit.current = { el, startText: el.textContent ?? "" };
      try {
        el.contentEditable = "plaintext-only";
      } catch {
        el.contentEditable = "true";
      }
      el.classList.add("uir-editing");
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    },
    [finishEdit],
  );

  // --- Edit-mode events ---

  useEffect(() => {
    if (!editing) {
      setHover(null);
      return;
    }
    const altKey = isMac() ? "⌥" : "Alt";

    const onMove = (e: MouseEvent) => {
      const el = inPanel(e.target) ? null : resolveHtmlElement(e.target);
      if (!el) {
        setHover(null);
        return;
      }
      const name = componentChain(el, 1)[0];
      const action = isTextOnly(el) ? t.hoverRewrite : t.hoverNote;
      const label = `${name ? `${name} · ` : ""}${action} · ${t.hoverStyle(altKey)}`;
      setHover({ rect: el.getBoundingClientRect(), label });
    };

    const onClick = (e: MouseEvent) => {
      if (inPanel(e.target)) return;
      const el = resolveHtmlElement(e.target);
      if (!el) return;
      if (activeEdit.current?.el === el) return; // cursor move while rewriting
      e.preventDefault();
      e.stopPropagation();
      if (e.altKey) {
        finishEdit(true);
        setNote(null);
        setStyleEl(el);
      } else if (!e.shiftKey && isTextOnly(el)) {
        setNote(null);
        startEdit(el);
      } else {
        finishEdit(true);
        setNote({ el, rect: el.getBoundingClientRect(), text: el.textContent ?? "" });
      }
    };

    // Stop link/button activation (and focus moving on mousedown)
    const swallow = (e: Event) => {
      if (inPanel(e.target)) return;
      if (activeEdit.current && e.target === activeEdit.current.el) return;
      e.preventDefault();
    };

    const onKey = (e: KeyboardEvent) => {
      if (!activeEdit.current) return;
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        finishEdit(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finishEdit(false);
      }
    };

    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("mousedown", swallow, true);
    document.addEventListener("submit", swallow, true);
    document.addEventListener("keydown", onKey, true);
    document.documentElement.classList.add("uir-edit-mode");
    return () => {
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("mousedown", swallow, true);
      document.removeEventListener("submit", swallow, true);
      document.removeEventListener("keydown", onKey, true);
      document.documentElement.classList.remove("uir-edit-mode");
      finishEdit(true);
    };
  }, [editing, startEdit, finishEdit, t]);

  // --- Shortcut: Alt+E toggles edit mode, Esc leaves it ---

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "KeyE") {
        e.preventDefault();
        setEditing((v) => !v);
        setOpen(true);
      } else if (e.key === "Escape" && !activeEdit.current && !note && !styleEl) {
        setEditing(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [note, styleEl]);

  // --- Export ---

  const sendToAi = useCallback(async () => {
    finishEdit(true);
    const prompt = buildPrompt(reviewStore.get(), lang);
    let copied = false;
    try {
      await navigator.clipboard.writeText(prompt);
      copied = true;
    } catch {
      // Even without clipboard access, the file copy remains
    }
    let saved: string | null = null;
    // null = no save attempted or copy-only (404: no route, a supported
    // setup). A string = the save failed and any existing request file is
    // stale; that must not look like copy-only success.
    let saveError: string | null = null;
    if (endpoint !== false) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "text/markdown" },
          body: prompt,
        });
        if (res.ok) saved = ((await res.json()) as { path: string }).path;
        else if (res.status !== 404) saveError = String(res.status);
      } catch {
        saveError = "network error";
      }
    }
    if (saveError && copied) showToast(t.toastSaveFailed(saveError), 8000);
    else if (saveError) showToast(t.toastCopyAndSaveFailed(saveError), 8000);
    else if (copied && saved) showToast(t.toastCopiedSaved(saved));
    else if (copied) showToast(t.toastCopied);
    else if (saved) showToast(t.toastSaved(saved));
    else showToast(t.toastFailed);
  }, [finishEdit, showToast, lang, endpoint, t]);

  const removeChange = (c: ReviewChange) => {
    const el = elementsById.get(c.id);
    if (c.kind === "text" && el?.isConnected && el.textContent?.trim() === c.after) {
      replaceOwnText(el, c.before);
    }
    if (c.kind === "style" && el) {
      restoreStyle(styleTargets(el, c.scope));
      if (styleEl === el) setStyleEl(null);
    }
    reviewStore.removeChange(c.id);
    setFocusRect(null);
  };

  const clearAll = () => {
    for (const c of reviewStore.get().changes) removeChange(c);
    reviewStore.clearChanges();
  };

  /** Open a change to edit it: note window, style window, or in-place rewrite */
  const openChange = (c: ReviewChange) => {
    if (c.url !== currentUrl()) {
      showToast(t.toastOtherScreen(c.url));
      return;
    }
    const el = findElement(c);
    if (!el) {
      showToast(t.toastNotFound);
      return;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setFocusRect(null);
    if (c.kind === "note") {
      setStyleEl(null);
      setNote({ el, rect: el.getBoundingClientRect(), text: c.text, edit: c });
      // Re-align the window after scrolling settles
      window.setTimeout(
        () =>
          setNote((n) => (n?.edit?.id === c.id ? { ...n, rect: el.getBoundingClientRect() } : n)),
        350,
      );
    } else if (c.kind === "style" && el instanceof HTMLElement) {
      setNote(null);
      setStyleEl(el);
    } else if (c.kind === "text" && el instanceof HTMLElement && isTextOnly(el)) {
      setNote(null);
      setEditing(true);
      window.setTimeout(() => startEdit(el), 0);
    }
  };

  const highlight = (c: ReviewChange | null) => {
    const el = c ? (elementsById.get(c.id) ?? safeQuery(c.selector)) : null;
    if (el?.isConnected) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      setFocusRect(el.getBoundingClientRect());
    } else setFocusRect(null);
  };

  const total = state.changes.length + state.variants.length;
  const mod = isMac() ? "⌥" : "Alt";

  return createPortal(
    <div {...{ [ROOT_ATTR]: "" }} className="uir-root">
      <style>{PANEL_CSS}</style>

      {hover && !note && <Box rect={hover.rect} label={hover.label} />}
      {focusRect && <Box rect={focusRect} tone="focus" />}
      {styleEl && styleRect && <Box rect={styleRect} tone="focus" />}
      {(open || editing) && (
        <NotePins
          notes={state.changes.filter(
            (c): c is NoteChange => c.kind === "note" && c.url === currentUrl(),
          )}
          findElement={findElement}
          onOpen={openChange}
          active={note?.edit?.id ?? null}
        />
      )}
      {(editing || hotVariant) && state.variants.length > 0 && (
        <VariantOverlays
          state={state}
          variants={editing ? state.variants : state.variants.filter((v) => v.id === hotVariant)}
          highlight={hotVariant}
          t={t}
        />
      )}

      {styleEl && (
        <StyleEditor
          key={idFor(styleEl)}
          el={styleEl}
          label={elementLabel(styleEl)}
          t={t}
          existing={reviewStore
            .get()
            .changes.find(
              (c): c is StyleChange => c.kind === "style" && c.id === `${idFor(styleEl)}-style`,
            )}
          onClose={() => setStyleEl(null)}
          onRect={setStyleRect}
          onChange={({ scope, props }) => {
            const id = `${idFor(styleEl)}-style`;
            if (Object.keys(props).length === 0) {
              reviewStore.removeChange(id);
              return;
            }
            recordVisible({
              kind: "style",
              id,
              scope,
              props,
              text: (styleEl.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
              classes: [...styleEl.classList].filter((c) => !c.startsWith(CLASS_PREFIX)).join(" "),
              viewportWidth: window.innerWidth,
              url: currentUrl(),
              selector: cssSelector(styleEl),
              components: componentChain(styleEl),
            });
          }}
        />
      )}

      {note && (
        <NotePopover
          draft={note}
          t={t}
          onCancel={() => setNote(null)}
          onDelete={
            note.edit
              ? () => {
                  if (note.edit) reviewStore.removeChange(note.edit.id);
                  setNote(null);
                }
              : undefined
          }
          onSubmit={(text) => {
            const el = note.el;
            if (note.edit) {
              reviewStore.upsertChange({ ...note.edit, note: text });
            } else {
              const id = `${idFor(el)}-note-${Date.now().toString(36)}`;
              elementsById.set(id, el);
              reviewStore.upsertChange({
                kind: "note",
                id,
                text: note.text,
                note: text,
                url: currentUrl(),
                selector: cssSelector(el),
                components: componentChain(el),
                variant: variantOf(el),
              });
            }
            setNote(null);
          }}
        />
      )}

      {open ? (
        <section className="uir-panel" aria-label={t.title}>
          <header className="uir-head">
            <strong>{t.title}</strong>
            <button
              type="button"
              className="uir-icon"
              onClick={() => setOpen(false)}
              title={t.close}
            >
              ×
            </button>
          </header>

          <button
            type="button"
            className={`uir-toggle${editing ? " is-on" : ""}`}
            onClick={() => setEditing((v) => !v)}
          >
            <span className="uir-dot" />
            {editing ? t.editing : t.editMode}
            <kbd>{mod}+E</kbd>
          </button>
          {editing && (
            <p className="uir-hint">
              {t.hintRewrite}
              <br />
              {t.hintNote}
              <br />
              {t.hintStyle(mod)}
            </p>
          )}

          <h3 className="uir-h">
            {t.changes} {state.changes.length > 0 && <span>{state.changes.length}</span>}
          </h3>
          {state.changes.length === 0 ? (
            <p className="uir-empty">{t.noChanges}</p>
          ) : (
            <ul className="uir-list">
              {state.changes.map((c) => (
                <li
                  key={c.id}
                  onMouseEnter={() => highlight(c)}
                  onMouseLeave={() => highlight(null)}
                >
                  <button
                    type="button"
                    className="uir-item uir-item-btn"
                    onClick={() => openChange(c)}
                    title={t.openChangeTitle}
                  >
                    {c.kind === "text" ? (
                      <>
                        <s>{c.before}</s>
                        <span>→ {c.after}</span>
                      </>
                    ) : c.kind === "style" ? (
                      <>
                        <span>
                          🎨{" "}
                          {Object.entries(c.props)
                            .map(([p, v]) => `${p}: ${v.after}`)
                            .join(" / ")}
                        </span>
                        <small>
                          {truncate(c.text, 40) || t.noText}
                          {c.scope === "class" && t.sameClassSuffix}
                        </small>
                      </>
                    ) : (
                      <>
                        <span>
                          <span className="uir-pin-inline">{noteNumber(state.changes, c.id)}</span>{" "}
                          {c.note}
                        </span>
                        <small>{truncate(c.text, 40)}</small>
                      </>
                    )}
                    <small className="uir-meta">
                      {c.components[0] ?? "?"} · {c.url}
                    </small>
                  </button>
                  <button
                    type="button"
                    className="uir-icon"
                    onClick={() => removeChange(c)}
                    title={t.removeChangeTitle}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h3 className="uir-h">
            {t.compare} {state.variants.length > 0 && <span>{state.variants.length}</span>}
          </h3>
          {state.variants.length > 0 && !editing && <p className="uir-hint">{t.compareHint}</p>}
          {state.variants.length === 0 ? (
            <p className="uir-empty">
              {t.noVariantPrefix}
              <code>&lt;Variant&gt;</code>
              {t.noVariantSuffix}
            </p>
          ) : (
            <ul className="uir-list">
              {state.variants.map((v) => {
                const chosen = selectedOption(state, v);
                return (
                  <li
                    key={v.id}
                    className="uir-variant"
                    onMouseEnter={() => {
                      setHotVariant(v.id);
                      document
                        .querySelector(`[${VARIANT_ATTR}="${CSS.escape(v.id)}"]`)
                        ?.firstElementChild?.scrollIntoView({
                          block: "nearest",
                          behavior: "smooth",
                        });
                    }}
                    onMouseLeave={() => setHotVariant(null)}
                  >
                    <div className="uir-item">
                      <code>{v.id}</code>
                      {v.description && <small>{v.description}</small>}
                      <div className="uir-seg">
                        {variantChoices(state, v).map((o) => (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={o === chosen}
                            className={o === chosen ? "is-on" : ""}
                            onClick={() => reviewStore.selectVariant(v.id, o)}
                          >
                            {o === EDITED ? t.edited : o}
                          </button>
                        ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <footer className="uir-foot">
            <button type="button" className="uir-primary" onClick={sendToAi} disabled={total === 0}>
              {t.sendToAi}
            </button>
            <button
              type="button"
              className="uir-ghost"
              onClick={clearAll}
              disabled={state.changes.length === 0}
            >
              {t.clearChanges}
            </button>
          </footer>
        </section>
      ) : (
        <button
          type="button"
          className="uir-fab"
          onClick={() => setOpen(true)}
          title={t.fabTitle(mod)}
        >
          <span className={`uir-dot${editing ? " is-on" : ""}`} />
          {t.title}
          {total > 0 && <span className="uir-badge">{total}</span>}
        </button>
      )}

      {toast && (
        <output className="uir-toast" aria-live="polite">
          {toast}
        </output>
      )}
    </div>,
    document.body,
  );
}

function Box({ rect, label, tone }: { rect: DOMRect; label?: string; tone?: "focus" }) {
  return (
    <div
      className={`uir-box${tone === "focus" ? " is-focus" : ""}`}
      style={{
        top: rect.top - 2,
        left: rect.left - 2,
        width: rect.width + 4,
        height: rect.height + 4,
      }}
    >
      {label && <span className="uir-box-label">{label}</span>}
    </div>
  );
}

function NotePopover({
  draft,
  t,
  onSubmit,
  onCancel,
  onDelete,
}: {
  draft: NoteDraft;
  t: Messages;
  onSubmit: (text: string) => void;
  onCancel: () => void;
  /** When editing an existing instruction */
  onDelete?: () => void;
}) {
  const [text, setText] = useState(draft.edit?.note ?? "");
  const save = () => {
    if (text.trim()) onSubmit(text.trim());
    else onDelete?.();
  };
  const top = Math.max(8, Math.min(draft.rect.bottom + 8, window.innerHeight - 160));
  const left = Math.max(8, Math.min(draft.rect.left, window.innerWidth - 328));
  return (
    <div className="uir-note" style={{ top, left }}>
      <small>
        {draft.edit ? t.noteEdit : t.noteWrite}：<code>{elementLabel(draft.el)}</code>
      </small>
      <textarea
        // biome-ignore lint/a11y/noAutofocus: ready to type as soon as it opens
        autoFocus
        value={text}
        placeholder={t.notePlaceholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            save();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }}
      />
      <div className="uir-note-foot">
        <small className="uir-meta">{draft.edit ? t.noteEnterSave : t.noteEnterAdd}</small>
        {onDelete && (
          <button type="button" className="uir-ghost uir-danger" onClick={onDelete}>
            {t.delete}
          </button>
        )}
        <button
          type="button"
          className="uir-primary uir-small"
          onClick={save}
          disabled={!text.trim() && !onDelete}
        >
          {draft.edit ? t.save : t.add}
        </button>
      </div>
    </div>
  );
}

/** Element for a change (recorded element, else found by selector) */
function findElement(c: ReviewChange): Element | null {
  const known = elementsById.get(c.id) ?? elementsById.get(c.id.replace(/-(style|note-.+)$/, ""));
  if (known?.isConnected) return known;
  const found = safeQuery(c.selector);
  if (found) elementsById.set(c.id, found);
  return found;
}

/** Instruction number (same in the pins and the list) */
function noteNumber(changes: ReviewChange[], id: string): number {
  return changes.filter((c) => c.kind === "note").findIndex((c) => c.id === id) + 1;
}

/** Short element name (e.g. h1.page-title) */
function elementLabel(el: Element): string {
  const cls = [...el.classList].find((c) => !c.startsWith(CLASS_PREFIX));
  return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
}

/** The <Variant> wrapping an element and the option currently showing */
function variantOf(el: Element): ElementInfo["variant"] {
  const marker = el.closest(`[${VARIANT_ATTR}]`);
  const id = marker?.getAttribute(VARIANT_ATTR);
  if (!id) return undefined;
  const s = reviewStore.get();
  const entry = s.variants.find((v) => v.id === id);
  if (!entry) return undefined;
  const chosen = selectedOption(s, entry);
  const option = chosen === EDITED ? (s.selection[id] === EDITED ? baseOf(id) : chosen) : chosen;
  return option ? { id, option } : undefined;
}

function baseOf(id: string): string | null {
  const s = reviewStore.get();
  for (let i = s.changes.length - 1; i >= 0; i--) {
    const v = s.changes[i]?.variant;
    if (v?.id === id) return v.option;
  }
  return null;
}

/**
 * Record a visible change (copy or style). Inside a variant, switch that
 * variant to the "edited" pseudo-option (the same option keeps rendering, so
 * React does not rebuild the DOM and the change stays).
 */
function recordVisible(change: ReviewChange) {
  const el = elementsById.get(change.id.replace(/-style$/, "")) ?? null;
  const variant = change.variant ?? (el ? variantOf(el) : undefined);
  reviewStore.upsertChange({ ...change, variant });
  if (variant && reviewStore.get().selection[variant.id] !== EDITED) {
    reviewStore.selectVariant(variant.id, EDITED);
  }
}

function safeQuery(selector: string): Element | null {
  try {
    return document.querySelector(selector);
  } catch {
    return null;
  }
}

/** Replace only the direct text (keeping React's text nodes) */
function replaceOwnText(el: Element, text: string) {
  const nodes = [...el.childNodes].filter(
    (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
  );
  if (nodes.length === 0) return;
  const [first, ...rest] = nodes;
  if (first) first.textContent = text;
  for (const n of rest) n.textContent = "";
}

function truncate(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}
