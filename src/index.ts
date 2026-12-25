/**
 * UI review panel (development only). See README.md.
 * - Put <UiReviewMount /> in your root layout
 * - Put `export { POST } from "@webbel/ui-review/server"` in a route to save requests to a file
 * - Import { Variant } from "@webbel/ui-review/variant" to compare options
 */

export type { Lang } from "./messages.js";
export { UiReviewMount, type UiReviewMountProps } from "./UiReviewMount.js";
