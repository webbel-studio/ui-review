# Releasing

Versions: while 0.x, breaking changes bump minor, everything else patch.
The public API is the documented exports plus the `.ui-review/request.md`
path; CSS class names and request wording are not API.

1. Put the version bump and CHANGELOG entry in a PR and merge it.
2. Tag the merge commit `vX.Y.Z` (must match `package.json`) and push the
   tag. `.github/workflows/release.yml` runs checks, the production
   exclusion check, and publishes with npm trusted publishing (OIDC,
   provenance is automatic for a public repo + public package). No
   long-lived token is stored anywhere.
3. Before the first tag, run the workflow manually (`workflow_dispatch`;
   manual runs are always dry runs) to exercise the release job's
   Node 24 / npm 11 path, including `npm pack --json` with `prepack`.
   It exercises everything except the actual publish.

## First publish (one time)

npm trusted publishing is configured per package in the package settings,
so the package must exist on the registry first; there is no
pre-registration. For 0.1.0:

1. Publish manually once from a logged-in machine (`npm publish --access
   public`, 2FA), or use `npm stage publish` and approve it.
2. Immediately add a trusted publisher in the package settings on
   npmjs.com: GitHub Actions, organization `webbel-studio`, repository
   `ui-review`, workflow `release.yml`, environment `npm-release`, and
   explicitly allow direct `npm publish` (new configurations only allow
   staged publishing by default).
3. The configuration must complete its first successful publish within
   2 days or it expires, so do this when the next release is ready to tag.
4. After the first trusted publish succeeds, set publishing access to
   "Require two-factor authentication and disallow tokens".

Requirements (npm docs, checked 2026-12-25): npm CLI >= 11.5.1 and
Node >= 22.14 in the publishing job; the release workflow uses Node 24.
