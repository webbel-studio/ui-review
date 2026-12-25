/**
 * Panel UI strings in Japanese and English. The Messages interface makes a
 * missing translation a type error.
 */

export type Lang = "ja" | "en";

export type StyleGroupKey = "color" | "text" | "spacing" | "layout";

export type StylePropKey =
  | "color"
  | "background-color"
  | "border-color"
  | "font-size"
  | "font-weight"
  | "line-height"
  | "text-align"
  | "padding"
  | "margin"
  | "width"
  | "height"
  | "border-radius"
  | "display"
  | "flex-direction"
  | "align-items"
  | "justify-content"
  | "gap";

export interface Messages {
  title: string;
  close: string;
  editMode: string;
  editing: string;
  hintRewrite: string;
  hintNote: string;
  hintStyle: (mod: string) => string;
  changes: string;
  noChanges: string;
  compare: string;
  compareHint: string;
  noVariantPrefix: string;
  noVariantSuffix: string;
  sendToAi: string;
  clearChanges: string;
  fabTitle: (mod: string) => string;
  hoverRewrite: string;
  hoverNote: string;
  hoverStyle: (mod: string) => string;
  edited: string;
  noText: string;
  sameClassSuffix: string;
  openChangeTitle: string;
  removeChangeTitle: string;
  toastCopiedSaved: (path: string) => string;
  toastCopied: string;
  toastSaved: (path: string) => string;
  toastFailed: string;
  toastSaveFailed: (status: string) => string;
  toastCopyAndSaveFailed: (status: string) => string;
  toastOtherScreen: (url: string) => string;
  toastNotFound: string;
  noteEdit: string;
  noteWrite: string;
  notePlaceholder: string;
  noteEnterSave: string;
  noteEnterAdd: string;
  delete: string;
  save: string;
  add: string;
  styleOfSuffix: string;
  styleHintTitle: string;
  closeEsc: string;
  sameClassAll: (count: number) => string;
  resetAll: string;
  varOption: string;
  varTitle: string;
  resetPropTitle: string;
  hiddenInVariant: string;
  styleGroups: Record<StyleGroupKey, string>;
  styleProps: Record<StylePropKey, string>;
}

const ja: Messages = {
  title: "UI レビュー",
  close: "閉じる",
  editMode: "編集モードにする",
  editing: "編集モード中",
  hintRewrite: "文字をクリックで書き換え（Enter で確定・Esc で取り消し）。",
  hintNote: "Shift+クリックで、その要素への指示を書く。",
  hintStyle: (mod) => `${mod}+クリックで、色・文字・余白・並びを試す。`,
  changes: "変更",
  noChanges: "まだありません",
  compare: "比較",
  compareHint: "編集モードにすると、切り替えられる箇所に枠が出て、その場で切り替えられます。",
  noVariantPrefix: "この画面に ",
  noVariantSuffix:
    " はありません。AI に「旧版も残して比較できるように直して」と頼むと、ここに出ます。",
  sendToAi: "AI に渡す",
  clearChanges: "変更をクリア",
  fabTitle: (mod) => `UI レビュー（${mod}+E で編集モード）`,
  hoverRewrite: "クリックで書き換え",
  hoverNote: "クリックで指示",
  hoverStyle: (mod) => `${mod}+クリックでスタイル`,
  edited: "編集後",
  noText: "（文字なし）",
  sameClassSuffix: "・同じクラスすべて",
  openChangeTitle: "押すと開いて直せます",
  removeChangeTitle: "取り消す",
  toastCopiedSaved: (path) =>
    `コピーしました（${path} にも保存）。AI に貼るか「${path} を読んで直して」と伝えてください`,
  toastCopied: "依頼文をコピーしました。AI に貼ってください",
  toastSaved: (path) => `${path} に保存しました。AI に「${path} を読んで直して」と伝えてください`,
  toastFailed: "書き出せませんでした",
  toastSaveFailed: (status) =>
    `コピーはしましたが、ファイルに保存できませんでした（${status}）。既存の .ui-review/request.md は古い内容のままです。AI には貼り付けで渡してください`,
  toastCopyAndSaveFailed: (status) =>
    `コピーもファイル保存もできませんでした（${status}）。依頼文は渡せていません。localhost で開き直すか、保存先ルートを設定してください`,
  toastOtherScreen: (url) => `この変更は別の画面（${url}）のものです`,
  toastNotFound: "この画面で要素が見つかりません（比較で別の案を出しているかもしれません）",
  noteEdit: "指示を直す",
  noteWrite: "指示を書く",
  notePlaceholder: "例：もう少し余白を詰める / ボタンを主色に",
  noteEnterSave: "Enter で保存・Shift+Enter で改行・Esc で閉じる",
  noteEnterAdd: "Enter で追加・Shift+Enter で改行・Esc で閉じる",
  delete: "削除",
  save: "保存",
  add: "追加",
  styleOfSuffix: " のスタイル",
  styleHintTitle: "数値は ↑↓ で 1、Shift で 10 ずつ。Esc で閉じる",
  closeEsc: "閉じる（Esc）",
  sameClassAll: (count) => `同じクラスの要素すべて${count > 0 ? `（${count} 個）` : ""}`,
  resetAll: "すべて戻す",
  varOption: "変数",
  varTitle: "サイトの色の変数から選ぶ",
  resetPropTitle: "元に戻す",
  hiddenInVariant: "（この案では非表示）",
  styleGroups: { color: "色", text: "文字", spacing: "余白・大きさ", layout: "並び" },
  styleProps: {
    color: "文字",
    "background-color": "背景",
    "border-color": "枠線",
    "font-size": "大きさ",
    "font-weight": "太さ",
    "line-height": "行の高さ",
    "text-align": "揃え",
    padding: "内側",
    margin: "外側",
    width: "幅",
    height: "高さ",
    "border-radius": "角の丸み",
    display: "表示",
    "flex-direction": "向き",
    "align-items": "縦揃え",
    "justify-content": "横揃え",
    gap: "間隔",
  },
};

const en: Messages = {
  title: "UI Review",
  close: "Close",
  editMode: "Edit mode",
  editing: "Editing",
  hintRewrite: "Click text to rewrite it (Enter to confirm, Esc to cancel).",
  hintNote: "Shift+click to write an instruction for that element.",
  hintStyle: (mod) => `${mod}+click to try colors, text, spacing, and layout.`,
  changes: "Changes",
  noChanges: "None yet",
  compare: "Compare",
  compareHint: "In edit mode, switchable spots get an outline and can be switched in place.",
  noVariantPrefix: "No ",
  noVariantSuffix:
    ' on this screen. Ask your AI to "keep the old version so I can compare" and it will show up here.',
  sendToAi: "Send to AI",
  clearChanges: "Clear changes",
  fabTitle: (mod) => `UI Review (${mod}+E for edit mode)`,
  hoverRewrite: "click to rewrite",
  hoverNote: "click for instruction",
  hoverStyle: (mod) => `${mod}+click for styles`,
  edited: "Edited",
  noText: "(no text)",
  sameClassSuffix: " · all with same class",
  openChangeTitle: "Click to open and edit",
  removeChangeTitle: "Remove",
  toastCopiedSaved: (path) =>
    `Copied (also saved to ${path}). Paste it to your AI, or say "read ${path} and fix it"`,
  toastCopied: "Request copied. Paste it to your AI.",
  toastSaved: (path) => `Saved to ${path}. Tell your AI to "read ${path} and fix it"`,
  toastFailed: "Could not export the request",
  toastSaveFailed: (status) =>
    `Copied, but saving to file failed (${status}). Any existing .ui-review/request.md is stale; paste the request to your AI instead.`,
  toastCopyAndSaveFailed: (status) =>
    `Neither copied nor saved (${status}); the request was not handed over. Open the dev server via localhost, or add the save route.`,
  toastOtherScreen: (url) => `This change belongs to another screen (${url})`,
  toastNotFound: "Element not found on this screen (another variant may be showing)",
  noteEdit: "Edit instruction",
  noteWrite: "Write an instruction",
  notePlaceholder: "e.g. tighten the spacing / make the button primary",
  noteEnterSave: "Enter to save · Shift+Enter for a new line · Esc to close",
  noteEnterAdd: "Enter to add · Shift+Enter for a new line · Esc to close",
  delete: "Delete",
  save: "Save",
  add: "Add",
  styleOfSuffix: " styles",
  styleHintTitle: "Numbers: ↑↓ by 1, Shift by 10. Esc to close",
  closeEsc: "Close (Esc)",
  sameClassAll: (count) => `All elements with the same class${count > 0 ? ` (${count})` : ""}`,
  resetAll: "Reset all",
  varOption: "Var",
  varTitle: "Pick from the site's color variables",
  resetPropTitle: "Reset",
  hiddenInVariant: "(hidden in this variant)",
  styleGroups: { color: "Color", text: "Text", spacing: "Spacing & size", layout: "Layout" },
  styleProps: {
    color: "Text",
    "background-color": "Background",
    "border-color": "Border",
    "font-size": "Size",
    "font-weight": "Weight",
    "line-height": "Line height",
    "text-align": "Align",
    padding: "Padding",
    margin: "Margin",
    width: "Width",
    height: "Height",
    "border-radius": "Radius",
    display: "Display",
    "flex-direction": "Direction",
    "align-items": "Align items",
    "justify-content": "Justify",
    gap: "Gap",
  },
};

const MESSAGES: Record<Lang, Messages> = { ja, en };

export function getMessages(lang: Lang): Messages {
  return MESSAGES[lang];
}

/** Pick a language from an explicit prop, else from the browser language. */
export function resolveLang(lang?: Lang): Lang {
  if (lang) return lang;
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("ja")) {
    return "ja";
  }
  return "en";
}
