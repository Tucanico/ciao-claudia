# Changelog

## 2026-12-30 13:04 — chore(deps): upgrade mongodb to 7.10.1 and patch indirect packages

`mongodb` 6 had a critical published vulnerability that is only fixed in version 7, which needs Node.js 20.19 or newer. `npm audit fix` also updated the indirect packages with known fixes, such as `sharp` and `lodash`. What remains in production is the `postcss` bundled inside Next.js, fixed in Next.js 16.

## 2026-12-30 13:02 — chore(deps): upgrade Next.js to 15.5.31

Next.js 15.4.10 fixed the React Server Components vulnerability but still had other published ones, some of them critical. `eslint-config-next` moves to the same version. No code changes were needed.

## 2026-12-30 12:56 — fix(security): validate uploads, configuration from the environment

The upload endpoint only accepts JPEG images of up to 4 MB, and the gallery only accepts photos from this app's own Cloudinary folder. Before, both passed on whatever a visitor sent. The upload endpoint no longer logs its configuration, and the seed script reads the database connection from `MONGODB_URI` only.

Removed what nothing used: the `/api/stories` route, the two seed scripts that filled its database, and the `resend` package. The README now describes the app as it is.
