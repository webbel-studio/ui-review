/**
 * State for the UI review panel (development only).
 * Holds the trial changes made on screen and the variant selections.
 * Source files are never touched: the state becomes a request for the AI
 * (see prompt.ts).
 */

import { CHANGES_KEY, EDITED, SELECTION_KEY } from "./constants.js";

export interface ElementInfo {
  /** URL of the screen where the change was tried (path and query) */
  url: string;
  /** CSS selector pointing at the element (approximate) */
  selector: string;
  /** React component names, innermost first (e.g. PostCard › PostList) */
  components: string[];
  /** If tried inside a <Variant>, that variant and the option showing at the time */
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
  /** The element's text (a clue for the AI to find the spot) */
  text: string;
  note: string;
}

export interface StyleChange extends ElementInfo {
  kind: "style";
  id: string;
  /** The element's text (a clue for the AI to find the spot) */
  text: string;
  /** The element's classes (Tailwind classes or CSS class names) */
  classes: string;
  /** Just the picked element, or every element with the same class */
  scope: "element" | "class";
  /** Viewport width when tried (px) */
  viewportWidth: number;
  /** Property → value before (computed) and after */
  props: Record<string, { before: string; after: string }>;
}

export type ReviewChange = TextChange | NoteChange | StyleChange;

export interface VariantEntry {
  id: string;
  options: string[];
  /** Comparison memo (the Variant description) */
  description?: string;
}

export interface ReviewState {
  changes: ReviewChange[];
  variants: VariantEntry[];
  /** Variant id → selected option */
  selection: Record<string, string>;
}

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
    // The panel keeps working even when storage is unavailable
  }
}

function isReviewChange(value: unknown): value is ReviewChange {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    (c.kind === "text" || c.kind === "note" || c.kind === "style") &&
    typeof c.id === "string" &&
    typeof c.url === "string" &&
    typeof c.selector === "string" &&
    Array.isArray(c.components)
  );
}

const isBrowser = typeof window !== "undefined";
const session = () => window.sessionStorage;
const local = () => window.localStorage;

let state: ReviewState = {
  changes: isBrowser ? readJson<unknown[]>(session, CHANGES_KEY, []).filter(isReviewChange) : [],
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
    // If the last change inside a variant goes away, fall back from the
    // "edited" pseudo-option to the option it was based on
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

/** The option the trial changes inside a variant were based on (the latest one), or null */
export function editedBase(s: ReviewState, entry: VariantEntry): string | null {
  for (let i = s.changes.length - 1; i >= 0; i--) {
    const v = s.changes[i]?.variant;
    if (v?.id === entry.id && entry.options.includes(v.option)) return v.option;
  }
  return null;
}

/** Selectable options. Adds the "edited" pseudo-option when trial changes exist inside */
export function variantChoices(s: ReviewState, entry: VariantEntry): string[] {
  return editedBase(s, entry) ? [...entry.options, EDITED] : entry.options;
}

/** The selected option (including "edited"). First option when unset or unknown */
export function selectedOption(s: ReviewState, entry: VariantEntry): string {
  const chosen = s.selection[entry.id];
  return chosen && variantChoices(s, entry).includes(chosen) ? chosen : (entry.options[0] ?? "");
}

/** The option actually rendered ("edited" renders the option it was based on) */
export function renderedOption(s: ReviewState, entry: VariantEntry): string {
  const chosen = selectedOption(s, entry);
  return chosen === EDITED ? (editedBase(s, entry) ?? entry.options[0] ?? "") : chosen;
}
