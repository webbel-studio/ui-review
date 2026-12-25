# Changelog

## 0.1.0 (unreleased)

First standalone release, extracted from the Knit repository's internal
`tools/ui-review` panel.

- Dev-only UI review panel for React 19 / Next.js App Router: trial-edit
  copy, attach instructions, try styles, compare `<Variant>` options, and
  hand the result to an AI coding agent (clipboard and/or
  `.ui-review/request.md`).
- Japanese and English panel and request text.
- Guarded save handler (`@webbel/ui-review/server`): loopback Host only,
  required Origin, `text/markdown`, 512 KiB limit, fixed output path.
- `npx @webbel/ui-review check` fails while a `<Variant>` import remains.
- Production exclusion verified in CI from the packed tarball
  (Turbopack and webpack).
