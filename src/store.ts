/**
 * UI レビューツールの状態（開発時だけ使う）。
 * 画面で試した変更と、比較中の版の選択を持つ。ソースは書き換えない：内容を AI への依頼文にして渡す。
 */

export interface ElementInfo {
  /** 変更した画面の URL（パスとクエリ） */
  url: string;
  /** 要素を指す CSS セレクタ（目安） */
  selector: string;
  /** 外側に向かって並べた React コンポーネント名（例：PostCard › PostList） */
  components: string[];
  /** <Variant> の中で試した変更なら、その版と、そのとき出ていた案 */
  variant?: { id: string; option: string };
}

export interface TextChange extends ElementInfo {
  kind: "text";
  id: string;
  before: string;
  after: string;
}

export interface NoteChange extends ElementInfo {
  kind: "note";
  id: string;
  /** 要素の文字（AI が場所を探す手がかり） */
  text: string;
  note: string;
}

export interface StyleChange extends ElementInfo {
  kind: "style";
  id: string;
  /** 要素の文字（AI が場所を探す手がかり） */
  text: string;
  /** 要素のクラス（Tailwind のクラスや CSS のクラス名） */
  classes: string;
  /** 選んだ要素だけか、同じクラスの要素すべてか */
  scope: "element" | "class";
  /** 試したときの画面幅（px） */
  viewportWidth: number;
  /** プロパティ → 変更前（計算済みの値）と変更後 */
  props: Record<string, { before: string; after: string }>;
}

export type ReviewChange = TextChange | NoteChange | StyleChange;

export interface VariantEntry {
  id: string;
  options: string[];
  /** 比較のメモ（Variant の description） */
  description?: string;
}

export interface ReviewState {
  changes: ReviewChange[];
  variants: VariantEntry[];
  /** 版の id → 選んでいる案 */
  selection: Record<string, string>;
}

const CHANGES_KEY = "knit-ui-review:changes";
const SELECTION_KEY = "knit-ui-review:variants";

function readJson<T>(storage: () => Storage, key: string, fallback: T): T {
  try {
    const raw = storage().getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage: () => Storage, key: string, value: unknown) {
  try {
    storage().setItem(key, JSON.stringify(value));
  } catch {
    // 保存できなくても画面上の操作は続けられる
  }
}

const isBrowser = typeof window !== "undefined";
const session = () => window.sessionStorage;
const local = () => window.localStorage;

let state: ReviewState = {
  changes: isBrowser ? readJson<ReviewChange[]>(session, CHANGES_KEY, []) : [],
  variants: [],
  selection: isBrowser ? readJson<Record<string, string>>(local, SELECTION_KEY, {}) : {},
};

const listeners = new Set<() => void>();

function set(next: Partial<ReviewState>) {
  state = { ...state, ...next };
  if (isBrowser) {
    if (next.changes) writeJson(session, CHANGES_KEY, state.changes);
    if (next.selection) writeJson(local, SELECTION_KEY, state.selection);
  }
  for (const l of listeners) l();
}

export const reviewStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => state,

  upsertChange(change: ReviewChange) {
    const i = state.changes.findIndex((c) => c.id === change.id);
    const changes = [...state.changes];
    if (i === -1) changes.push(change);
    else changes[i] = change;
    set({ changes });
  },
  removeChange(id: string) {
    const removed = state.changes.find((c) => c.id === id);
    const changes = state.changes.filter((c) => c.id !== id);
    // 「編集後」を選んでいた版の変更がなくなったら、元にした案へ戻す
    const v = removed?.variant;
    const selection = { ...state.selection };
    if (v && selection[v.id] === EDITED && !changes.some((c) => c.variant?.id === v.id)) {
      selection[v.id] = v.option;
    }
    set({ changes, selection });
  },
  clearChanges() {
    set({ changes: [] });
  },

  registerVariant(entry: VariantEntry) {
    const others = state.variants.filter((v) => v.id !== entry.id);
    set({ variants: [...others, entry].sort((a, b) => a.id.localeCompare(b.id)) });
    return () => set({ variants: state.variants.filter((v) => v.id !== entry.id) });
  },
  selectVariant(id: string, option: string) {
    set({ selection: { ...state.selection, [id]: option } });
  },
};

/** 「編集後」の案：ある案に、画面で試した変更を重ねたもの */
export const EDITED = "編集後";

/** 版の中で試した変更が元にした案（最後に試した変更のもの）。変更がなければ null */
export function editedBase(s: ReviewState, entry: VariantEntry): string | null {
  for (let i = s.changes.length - 1; i >= 0; i--) {
    const v = s.changes[i]?.variant;
    if (v?.id === entry.id && entry.options.includes(v.option)) return v.option;
  }
  return null;
}

/** 選べる案。版の中で試した変更があれば「編集後」を足す */
export function variantChoices(s: ReviewState, entry: VariantEntry): string[] {
  return editedBase(s, entry) ? [...entry.options, EDITED] : entry.options;
}

/** 選んでいる案（「編集後」を含む）。未選択・存在しない案なら最初の案 */
export function selectedOption(s: ReviewState, entry: VariantEntry): string {
  const chosen = s.selection[entry.id];
  return chosen && variantChoices(s, entry).includes(chosen) ? chosen : (entry.options[0] ?? "");
}

/** 実際に描く案（「編集後」なら元にした案） */
export function renderedOption(s: ReviewState, entry: VariantEntry): string {
  const chosen = selectedOption(s, entry);
  return chosen === EDITED ? (editedBase(s, entry) ?? entry.options[0] ?? "") : chosen;
}

/** AI に渡す依頼文（Markdown）を作る */
export function buildPrompt(s: ReviewState): string {
  const lines: string[] = ["# UI レビューの依頼", ""];
  const texts = s.changes.filter((c): c is TextChange => c.kind === "text");
  const notes = s.changes.filter((c): c is NoteChange => c.kind === "note");
  const styles = s.changes.filter((c): c is StyleChange => c.kind === "style");

  if (texts.length > 0) {
    lines.push(
      "## 文言の変更",
      "",
      "画面上で試した書き換えです。文言の定義（i18n の辞書・`messages` など）を探して直してください。日英の両方がある文言は、もう片方の言語も同じ意図で直してください。",
      "",
    );
    for (const c of texts) {
      lines.push(
        `- 「${c.before}」→「${c.after}」`,
        `  - 画面: \`${c.url}\` / 部品: ${formatComponents(c.components)} / 要素: \`${c.selector}\`${inVariant(c)}`,
      );
    }
    lines.push("");
  }

  if (notes.length > 0) {
    lines.push("## 見た目・挙動の指示", "");
    for (const c of notes) {
      lines.push(
        `- ${c.note}`,
        `  - 対象: 「${truncate(c.text, 60)}」 / 画面: \`${c.url}\` / 部品: ${formatComponents(c.components)} / 要素: \`${c.selector}\`${inVariant(c)}`,
      );
    }
    lines.push("");
  }

  if (styles.length > 0) {
    lines.push(
      "## スタイルの変更",
      "",
      "画面上で試したスタイルです。値は試しに当てたもので、そのまま書き写す必要はありません。そのアプリの書き方（Tailwind のクラス・CSS ファイル・CSS 変数）に合わせて直してください。`var(--…)` はサイトの CSS 変数なので、そのまま使ってください。「同じクラスの要素すべて」は、その部品の全部に効かせたい変更です。",
      "",
    );
    for (const c of styles) {
      const scope = c.scope === "class" ? "同じクラスの要素すべて" : "この要素だけ";
      lines.push(
        `- 「${truncate(c.text, 40) || "（文字なし）"}」（${scope}・画面幅 ${c.viewportWidth}px）`,
        `  - 画面: \`${c.url}\` / 部品: ${formatComponents(c.components)} / 要素: \`${c.selector}\`${inVariant(c)}`,
      );
      if (c.classes) lines.push(`  - クラス: \`${c.classes}\``);
      for (const [prop, v] of Object.entries(c.props)) {
        lines.push(`  - \`${prop}\`: \`${v.before}\` → \`${v.after}\``);
      }
    }
    lines.push("");
  }

  if (s.variants.length > 0) {
    lines.push(
      "## 比較の結果",
      "",
      "次の `<Variant>` は選んだ案に確定してください（ほかの案と `<Variant>` を消し、選んだ案の中身だけを残す）。",
      "",
    );
    for (const v of s.variants) {
      const chosen = selectedOption(s, v);
      if (chosen === EDITED) {
        lines.push(
          `- \`${v.id}\`: **${renderedOption(s, v)}** を採用し、その中で画面で試した変更（上の一覧で「比較 \`${v.id}\`」と付いたもの）も反映`,
        );
      } else {
        const ignored = s.changes.some((c) => c.variant?.id === v.id);
        lines.push(
          `- \`${v.id}\`: **${chosen}** を採用${ignored ? "（この版の中で試した変更は採用しない）" : ""}`,
        );
      }
    }
    lines.push("");
  }

  if (texts.length === 0 && notes.length === 0 && styles.length === 0 && s.variants.length === 0) {
    lines.push("（変更はありません）", "");
  }
  return lines.join("\n");
}

function inVariant(c: ElementInfo): string {
  return c.variant ? ` / 比較 \`${c.variant.id}\` の「${c.variant.option}」案の中` : "";
}

function formatComponents(components: string[]): string {
  return components.length > 0 ? components.map((n) => `\`${n}\``).join(" › ") : "（不明）";
}

function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}
