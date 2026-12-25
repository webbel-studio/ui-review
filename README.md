# @webbel/ui-review

A dev-only UI review panel for React 19 / Next.js (App Router). On your dev
server you can trial-edit copy in place, attach instructions to elements, try
style changes, and compare alternative implementations — then hand the result
to your AI coding agent as a written request. Source files are never touched
by the panel; applying the changes is the AI's job.

[日本語 README](README.ja.md)

## Install (2 required steps)

```sh
npm i -D @webbel/ui-review
```

Add the mount to your root layout. In an existing layout, only the import
and the `<UiReviewMount />` line are new — keep your fonts, metadata, and
CSS imports as they are:

```tsx
// app/layout.tsx
import { UiReviewMount } from "@webbel/ui-review";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <UiReviewMount />
      </body>
    </html>
  );
}
```

That is all you need: "Send to AI" copies the request to your clipboard.
The panel code is eliminated from production builds (verified in CI against
the packed tarball, Turbopack and webpack), and it hides itself in automated
browsers (`navigator.webdriver`), so E2E runs need no configuration. If you
want to verify the panel itself from Playwright, pass `enabled={true}`
(see Options) — that overrides the automated-browser hiding.

Optional steps:

3. **Save requests to a file** — add a one-line route (under `src/app/...`
   if your app uses a `src/` directory). The request is written to
   `.ui-review/request.md` at the repository root: the first directory found
   searching upward from the dev server's working directory that contains
   `.git` (in a monorepo that is the monorepo root, not the app folder; with
   no `.git` anywhere above, the working directory itself). A
   `.ui-review/.gitignore` is created for you:

   ```ts
   // app/api/dev/ui-review/route.ts
   export { POST } from "@webbel/ui-review/server";
   ```

4. **Point your AI at the bundled instructions** — add to your `AGENTS.md`
   (or `CLAUDE.md`):

   ```md
   ## UI review
   - When asked to "read .ui-review/request.md and fix it" or to "keep the old
     version so I can compare", follow node_modules/@webbel/ui-review/AI.md.
   - Copy lives in: <e.g. src/i18n>
   - Styles are written as: <e.g. Tailwind>
   ```

5. **Guard against leftover comparisons** — add to CI:

   ```sh
   npx @webbel/ui-review check
   ```

   Always use the scoped name: `npx ui-review` is a different package.

Note: because the layout imports the mount, **devDependencies must be
installed at build time**. A pipeline that runs `npm ci --omit=dev` before
building will fail to resolve the package.

## Using the panel

| Action                  | How                                                                                                                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Toggle edit mode        | `Alt+E` (Mac: `⌥E`), or the panel button                                                                                                                                                                                     |
| Rewrite copy            | In edit mode, click text and type over it (Enter confirms, Esc cancels). Only text-only elements are editable; mixed content opens an instruction instead                                                                    |
| Attach an instruction   | Shift+click an element (plain click works for non-text elements)                                                                                                                                                             |
| Try styles              | `Alt+click` (Mac: `⌥+click`) opens color / text / spacing / layout controls. Numbers step with ↑↓ (Shift = 10). Colors can come from your site's CSS variables. "All elements with the same class" applies to every instance |
| Check where a change is | Hover the list item; instructions show numbered pins on the page                                                                                                                                                             |
| Edit a change           | Click the list item or its pin                                                                                                                                                                                               |
| Send to AI              | Copies the request and, with the route installed, saves `.ui-review/request.md`. Paste it to your AI, or say "read `.ui-review/request.md` and fix it"                                                                       |

Trial changes survive reloads within the tab and are re-applied on the same
screen. Nothing is written to your source files.

### Comparing options (`<Variant>`)

Ask your AI to "keep the old version so I can compare". It wraps the spot:

```tsx
import { Variant } from "@webbel/ui-review/variant";

<Variant
  id="post-card-header"
  description="Heading position"
  options={{ before: <OldHeader />, after: <NewHeader /> }}
/>
```

In edit mode the spot gets an outline and switch buttons (also in the
panel's Compare list). Pick one, send to AI, and it settles the code on the
chosen option and removes the rest. In production the first option always
renders. `npx @webbel/ui-review check` fails while any variant import
remains, so comparisons cannot be committed by accident.

## Options

```tsx
<UiReviewMount
  enabled={process.env.UI_REVIEW === "off" ? false : undefined} // unset: hide only in automated browsers
  lang="en" // default: browser language (ja* → Japanese)
  endpoint="/api/dev/ui-review" // default shown; false = clipboard only
/>
```

Include your `basePath` in `endpoint` if the app has one. There is no
environment variable and no `instructions` prop by design: this is a client
component, so strings passed to it would ship in the production payload.
Project guidance belongs in `AGENTS.md`.

The server handler can be configured when the defaults do not fit:

```ts
import { createUiReviewHandler } from "@webbel/ui-review/server";

export const POST = createUiReviewHandler({
  root: "/path/to/project", // default: search upward for .git
  allowedHosts: ["dev.internal"], // default: loopback only
});
```

## Security notes

`.ui-review/request.md` becomes instructions for an AI agent, so the save
endpoint is guarded: development only (404 in production), loopback `Host`
only (defeats DNS rebinding), `Origin` required and matched against the
`Host` header, `text/markdown` only, 512 KiB limit, fixed output path, no
CORS. The package has no install scripts, no telemetry, and makes no
external calls.

What this cannot stop:

- **Another process on the same machine** forging headers. It runs as your
  user and could write the file directly anyway.
- **Other devices on your LAN**: Next listens on all interfaces by default,
  so with a plain `next dev` they can reach the save route and forge `Host`
  and `Origin`. Keep the dev server on loopback (`next dev -H 127.0.0.1`)
  or accept the risk knowingly.
- **Secrets in the page URL**: the request includes the screen URL with its
  query string. Check before sending from a screen whose URL contains
  secrets. Quoted screen text is escaped and marked as data in the request,
  but you are still handing page content to your AI.

Known limitations: a strict CSP or a modal that traps focus can interfere
with the panel; React 18, Pages Router, Vite, and non-React frameworks are
not supported in v1 (the save handler is plain `Request`/`Response`, and the
copy flow may work elsewhere, but it is unverified).

## Support

Issues are welcome, but this is built first for the author's own projects
and fixes are not guaranteed.

## License

MIT. Originally developed inside the Knit repository and extracted as a
standalone package.
