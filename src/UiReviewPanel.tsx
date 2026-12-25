"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { componentChain, cssSelector, hasOwnText } from "./inspect.js";
import { NotePins } from "./NotePins.js";
import { StyleEditor } from "./StyleEditor.js";
import {
  buildPrompt,
  EDITED,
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

/** パネル自身の要素。編集モードのクリックやホバーの対象から外す */
const ROOT_ATTR = "data-knit-ui-review";

interface NoteDraft {
  el: Element;
  rect: DOMRect;
  text: string;
  /** 書いた指示を直すときの、その指示 */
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

export function UiReviewPanel() {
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

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 2600);
  }, []);

  // 再読み込みの後も、同じ画面の変更を画面に当て直す
  // biome-ignore lint/correctness/useExhaustiveDependencies: 初回だけ当てる（reapplyChanges は安定）
  useEffect(() => {
    const t = window.setTimeout(() => reapplyChanges(() => true), 300);
    return () => window.clearTimeout(t);
  }, []);

  // 比較の案を切り替えたとき：「編集後」なら画面での変更を当て直し、ほかの案なら外す
  // （案が作り直されると変更は消え、同じ形の案だと React が要素を使い回して変更が残るため、どちらも明示的に揃える）
  const variantKey = JSON.stringify(
    state.variants
      .filter((v) => state.changes.some((c) => c.variant?.id === v.id))
      .map((v) => [v.id, selectedOption(state, v)]),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: 選択が変わったときだけ動かす
  useEffect(() => {
    const t = window.setTimeout(() => {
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
    return () => window.clearTimeout(t);
  }, [variantKey]);

  /** 画面での変更を当て直す（版の中の変更は、その版で「編集後」を選んでいるときだけ） */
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
      if (!el || !hasOwnText(el) || el.textContent?.trim() !== c.before.trim()) continue;
      replaceOwnText(el, c.after);
      elementIds.set(el, c.id);
      elementsById.set(c.id, el);
    }
  }, []);

  // --- その場での書き換え ---

  const finishEdit = useCallback((commit: boolean) => {
    const current = activeEdit.current;
    if (!current) return;
    activeEdit.current = null;
    const { el, startText } = current;
    el.removeAttribute("contenteditable");
    el.classList.remove("kur-editing");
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
      el.classList.add("kur-editing");
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    },
    [finishEdit],
  );

  // --- 編集モードのイベント ---

  useEffect(() => {
    if (!editing) {
      setHover(null);
      return;
    }
    const altKey = isMac() ? "⌥" : "Alt";

    const onMove = (e: MouseEvent) => {
      if (inPanel(e.target) || !(e.target instanceof Element)) {
        setHover(null);
        return;
      }
      const el = e.target;
      const name = componentChain(el, 1)[0];
      const action = hasOwnText(el) ? "クリックで書き換え" : "クリックで指示";
      const label = `${name ? `${name} · ` : ""}${action}・${altKey}+クリックでスタイル`;
      setHover({ rect: el.getBoundingClientRect(), label });
    };

    const onClick = (e: MouseEvent) => {
      if (inPanel(e.target) || !(e.target instanceof HTMLElement)) return;
      const el = e.target;
      if (activeEdit.current?.el === el) return; // 書き換え中のカーソル移動
      e.preventDefault();
      e.stopPropagation();
      if (e.altKey) {
        finishEdit(true);
        setNote(null);
        setStyleEl(el);
      } else if (!e.shiftKey && hasOwnText(el)) {
        setNote(null);
        startEdit(el);
      } else {
        finishEdit(true);
        setNote({ el, rect: el.getBoundingClientRect(), text: el.textContent ?? "" });
      }
    };

    // リンクやボタンの動作を止める（mousedown でフォーカスが移るのも止める）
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
    document.documentElement.classList.add("kur-edit-mode");
    return () => {
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("mousedown", swallow, true);
      document.removeEventListener("submit", swallow, true);
      document.removeEventListener("keydown", onKey, true);
      document.documentElement.classList.remove("kur-edit-mode");
      finishEdit(true);
    };
  }, [editing, startEdit, finishEdit]);

  // --- ショートカット：Alt+E で編集モード、Esc で抜ける ---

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

  // --- 書き出し ---

  const sendToAi = useCallback(async () => {
    finishEdit(true);
    const prompt = buildPrompt(reviewStore.get());
    let copied = false;
    try {
      await navigator.clipboard.writeText(prompt);
      copied = true;
    } catch {
      // クリップボードが使えなくてもファイルには残す
    }
    let saved: string | null = null;
    try {
      const res = await fetch("/api/dev/ui-review", {
        method: "POST",
        headers: { "content-type": "text/markdown" },
        body: prompt,
      });
      if (res.ok) saved = ((await res.json()) as { path: string }).path;
    } catch {
      // 保存できなくてもコピーは済んでいる
    }
    if (copied && saved)
      showToast(
        `コピーしました（${saved} にも保存）。AI に貼るか「${saved} を読んで直して」と伝えてください`,
      );
    else if (copied) showToast("依頼文をコピーしました。AI に貼ってください");
    else if (saved)
      showToast(`${saved} に保存しました。AI に「${saved} を読んで直して」と伝えてください`);
    else showToast("書き出せませんでした");
  }, [finishEdit, showToast]);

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

  /** 変更を開いて直す：指示は指示の窓、スタイルはスタイルの窓、文言はその場の書き換え */
  const openChange = (c: ReviewChange) => {
    if (c.url !== currentUrl()) {
      showToast(`この変更は別の画面（${c.url}）のものです`);
      return;
    }
    const el = findElement(c);
    if (!el) {
      showToast("この画面で要素が見つかりません（比較で別の案を出しているかもしれません）");
      return;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setFocusRect(null);
    if (c.kind === "note") {
      setStyleEl(null);
      setNote({ el, rect: el.getBoundingClientRect(), text: c.text, edit: c });
      // スクロールが終わってから窓の位置を合わせ直す
      window.setTimeout(
        () =>
          setNote((n) => (n?.edit?.id === c.id ? { ...n, rect: el.getBoundingClientRect() } : n)),
        350,
      );
    } else if (c.kind === "style" && el instanceof HTMLElement) {
      setNote(null);
      setStyleEl(el);
    } else if (c.kind === "text" && el instanceof HTMLElement) {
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
    <div {...{ [ROOT_ATTR]: "" }} className="kur-root">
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
        />
      )}

      {styleEl && (
        <StyleEditor
          key={idFor(styleEl)}
          el={styleEl}
          label={elementLabel(styleEl)}
          onRect={setStyleRect}
          existing={reviewStore
            .get()
            .changes.find(
              (c): c is StyleChange => c.kind === "style" && c.id === `${idFor(styleEl)}-style`,
            )}
          onClose={() => setStyleEl(null)}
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
              classes: [...styleEl.classList].filter((c) => !c.startsWith("kur-")).join(" "),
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
        <section className="kur-panel" aria-label="UI レビュー">
          <header className="kur-head">
            <strong>UI レビュー</strong>
            <button
              type="button"
              className="kur-icon"
              onClick={() => setOpen(false)}
              title="閉じる"
            >
              ×
            </button>
          </header>

          <button
            type="button"
            className={`kur-toggle${editing ? " is-on" : ""}`}
            onClick={() => setEditing((v) => !v)}
          >
            <span className="kur-dot" />
            {editing ? "編集モード中" : "編集モードにする"}
            <kbd>{mod}+E</kbd>
          </button>
          {editing && (
            <p className="kur-hint">
              文字をクリックで書き換え（Enter で確定・Esc で取り消し）。
              <br />
              Shift+クリックで、その要素への指示を書く。
              <br />
              {mod}+クリックで、色・文字・余白・並びを試す。
            </p>
          )}

          <h3 className="kur-h">
            変更 {state.changes.length > 0 && <span>{state.changes.length}</span>}
          </h3>
          {state.changes.length === 0 ? (
            <p className="kur-empty">まだありません</p>
          ) : (
            <ul className="kur-list">
              {state.changes.map((c) => (
                <li
                  key={c.id}
                  onMouseEnter={() => highlight(c)}
                  onMouseLeave={() => highlight(null)}
                >
                  <button
                    type="button"
                    className="kur-item kur-item-btn"
                    onClick={() => openChange(c)}
                    title="押すと開いて直せます"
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
                          {truncate(c.text, 40) || "（文字なし）"}
                          {c.scope === "class" && "・同じクラスすべて"}
                        </small>
                      </>
                    ) : (
                      <>
                        <span>
                          <span className="kur-pin-inline">{noteNumber(state.changes, c.id)}</span>{" "}
                          {c.note}
                        </span>
                        <small>{truncate(c.text, 40)}</small>
                      </>
                    )}
                    <small className="kur-meta">
                      {c.components[0] ?? "?"} · {c.url}
                    </small>
                  </button>
                  <button
                    type="button"
                    className="kur-icon"
                    onClick={() => removeChange(c)}
                    title="取り消す"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h3 className="kur-h">
            比較 {state.variants.length > 0 && <span>{state.variants.length}</span>}
          </h3>
          {state.variants.length > 0 && !editing && (
            <p className="kur-hint">
              編集モードにすると、切り替えられる箇所に枠が出て、その場で切り替えられます。
            </p>
          )}
          {state.variants.length === 0 ? (
            <p className="kur-empty">
              この画面に <code>&lt;Variant&gt;</code> はありません。AI
              に「旧版も残して比較できるように直して」と頼むと、ここに出ます。
            </p>
          ) : (
            <ul className="kur-list">
              {state.variants.map((v) => {
                const chosen = selectedOption(state, v);
                return (
                  <li
                    key={v.id}
                    className="kur-variant"
                    onMouseEnter={() => {
                      setHotVariant(v.id);
                      document
                        .querySelector(`[data-kur-variant="${CSS.escape(v.id)}"]`)
                        ?.firstElementChild?.scrollIntoView({
                          block: "nearest",
                          behavior: "smooth",
                        });
                    }}
                    onMouseLeave={() => setHotVariant(null)}
                  >
                    <div className="kur-item">
                      <code>{v.id}</code>
                      {v.description && <small>{v.description}</small>}
                      <div className="kur-seg">
                        {variantChoices(state, v).map((o) => (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={o === chosen}
                            className={o === chosen ? "is-on" : ""}
                            onClick={() => reviewStore.selectVariant(v.id, o)}
                          >
                            {o}
                          </button>
                        ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <footer className="kur-foot">
            <button type="button" className="kur-primary" onClick={sendToAi} disabled={total === 0}>
              AI に渡す
            </button>
            <button
              type="button"
              className="kur-ghost"
              onClick={clearAll}
              disabled={state.changes.length === 0}
            >
              変更をクリア
            </button>
          </footer>
        </section>
      ) : (
        <button
          type="button"
          className="kur-fab"
          onClick={() => setOpen(true)}
          title={`UI レビュー（${mod}+E で編集モード）`}
        >
          <span className={`kur-dot${editing ? " is-on" : ""}`} />
          UI レビュー
          {total > 0 && <span className="kur-badge">{total}</span>}
        </button>
      )}

      {toast && (
        <output className="kur-toast" aria-live="polite">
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
      className={`kur-box${tone === "focus" ? " is-focus" : ""}`}
      style={{
        top: rect.top - 2,
        left: rect.left - 2,
        width: rect.width + 4,
        height: rect.height + 4,
      }}
    >
      {label && <span className="kur-box-label">{label}</span>}
    </div>
  );
}

function NotePopover({
  draft,
  onSubmit,
  onCancel,
  onDelete,
}: {
  draft: NoteDraft;
  onSubmit: (text: string) => void;
  onCancel: () => void;
  /** 書いた指示を直しているときだけ */
  onDelete?: () => void;
}) {
  const [text, setText] = useState(draft.edit?.note ?? "");
  const save = () => {
    if (text.trim()) onSubmit(text.trim());
    else onDelete?.();
  };
  const top = Math.min(draft.rect.bottom + 8, window.innerHeight - 160);
  const left = Math.min(Math.max(draft.rect.left, 8), window.innerWidth - 328);
  return (
    <div className="kur-note" style={{ top, left }}>
      <small>
        {draft.edit ? "指示を直す" : "指示を書く"}：<code>{elementLabel(draft.el)}</code>
      </small>
      <textarea
        // biome-ignore lint/a11y/noAutofocus: 開いたらすぐ書けるように
        autoFocus
        value={text}
        placeholder="例：もう少し余白を詰める / ボタンを主色に"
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
      <div className="kur-note-foot">
        <small className="kur-meta">
          Enter で{draft.edit ? "保存" : "追加"}・Shift+Enter で改行・Esc で閉じる
        </small>
        {onDelete && (
          <button type="button" className="kur-ghost kur-danger" onClick={onDelete}>
            削除
          </button>
        )}
        <button
          type="button"
          className="kur-primary kur-small"
          onClick={save}
          disabled={!text.trim() && !onDelete}
        >
          {draft.edit ? "保存" : "追加"}
        </button>
      </div>
    </div>
  );
}

/** 変更の要素（記録した要素、なければセレクタで探す） */
function findElement(c: ReviewChange): Element | null {
  const known = elementsById.get(c.id) ?? elementsById.get(c.id.replace(/-(style|note-.+)$/, ""));
  if (known?.isConnected) return known;
  const found = safeQuery(c.selector);
  if (found) elementsById.set(c.id, found);
  return found;
}

/** 指示の通し番号（画面のピンと一覧で同じ番号） */
function noteNumber(changes: ReviewChange[], id: string): number {
  return changes.filter((c) => c.kind === "note").findIndex((c) => c.id === id) + 1;
}

/** 要素の短い名前（h1.hx-page-title など） */
function elementLabel(el: Element): string {
  const cls = [...el.classList].find((c) => !c.startsWith("kur-"));
  return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
}

/** 要素を囲む <Variant> と、いま出ている案 */
function variantOf(el: Element): ElementInfo["variant"] {
  const marker = el.closest("[data-kur-variant]");
  const id = marker?.getAttribute("data-kur-variant");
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
 * 画面の見た目を変える変更（文言・スタイル）を記録する。版の中なら、その版を「編集後」に切り替える
 * （同じ案を描いたままなので、React は DOM を作り直さず、変更は残る）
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

/** 直下の文字だけを差し替える（React が持つテキストノードはそのまま使う） */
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
