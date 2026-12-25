/**
 * Names shared across the panel, the variant marker, storage, and the server.
 * Keeping them in one place means a rename cannot drift between files.
 */

/** Attribute on the panel root element; clicks inside it are never treated as page edits. */
export const ROOT_ATTR = "data-ui-review-root";

/** Attribute on the marker element a <Variant> renders in development. */
export const VARIANT_ATTR = "data-ui-review-variant";

/** Prefix for every CSS class the panel injects. */
export const CLASS_PREFIX = "uir-";

/** Prefix for the panel's CSS variables. */
export const CSS_VAR_PREFIX = "--uir-";

/** sessionStorage key for trial changes (per tab). */
export const CHANGES_KEY = "webbel-ui-review:v1:changes";

/** localStorage key for variant selections. */
export const SELECTION_KEY = "webbel-ui-review:v1:selection";

/**
 * Internal value for the "edited" pseudo-option of a variant: a real option
 * with the trial changes made inside it layered on top. The leading NUL keeps
 * it from colliding with any option name a user could write; the label shown
 * in the panel comes from messages (edited), never from this value.
 */
export const EDITED = "\u0000edited";

/** Default endpoint the panel POSTs the request to. */
export const DEFAULT_ENDPOINT = "/api/dev/ui-review";

/** Where the server handler writes the request, relative to the project root. */
export const OUTPUT_PATH = ".ui-review/request.md";
