"use client";

import { type ComponentType, useEffect, useState } from "react";
import { DEFAULT_ENDPOINT } from "./constants.js";
import { type Lang, resolveLang } from "./messages.js";

export interface UiReviewMountProps {
  /**
   * Whether to show the panel. When omitted, it hides only in automated
   * browsers (navigator.webdriver), so E2E runs need no configuration.
   * Even `true` never shows it in production.
   */
  enabled?: boolean;
  /** Panel and request language. Defaults to the browser language (ja* → "ja", else "en"). */
  lang?: Lang;
  /**
   * Where to POST the request so it is saved to a file.
   * Defaults to "/api/dev/ui-review"; `false` means copy to clipboard only.
   * Include your basePath if the app has one.
   */
  endpoint?: string | false;
}

interface PanelProps {
  lang: Lang;
  endpoint: string | false;
}

/** Whether the panel may show, ignoring the production check. */
export function shouldShow(enabled?: boolean): boolean {
  if (enabled !== undefined) return enabled;
  return typeof navigator === "undefined" || !navigator.webdriver;
}

/**
 * Entry point for the UI review panel. Lazy-loads the panel only on the dev
 * server; in production builds the NODE_ENV branch removes the panel code
 * from the bundle entirely, leaving this no-op mount.
 *
 * There is deliberately no `instructions` prop: this is a client component,
 * so any string passed here would ship in the production RSC payload and
 * leak project internals. Project guidance goes in AGENTS.md instead.
 */
export function UiReviewMount({ enabled, lang, endpoint }: UiReviewMountProps) {
  const [Panel, setPanel] = useState<ComponentType<PanelProps> | null>(null);

  useEffect(() => {
    let alive = true;
    // Keep the condition inside the if: an early return stops bundlers from
    // eliminating the import(), and the panel chunk would ship to production.
    if (process.env.NODE_ENV === "development" && shouldShow(enabled)) {
      import("./UiReviewPanel.js").then((m) => {
        if (alive) setPanel(() => m.UiReviewPanel);
      });
    } else {
      setPanel(null);
    }
    return () => {
      alive = false;
    };
  }, [enabled]);

  return Panel ? <Panel lang={resolveLang(lang)} endpoint={endpoint ?? DEFAULT_ENDPOINT} /> : null;
}
