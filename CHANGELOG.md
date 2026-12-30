# Changelog

## 2026-12-30 14:31 — feat(stories): stories in a file, editable from the admin site

The 20 stories, each in Italian and English, move from MongoDB to `src/content/stories.json`, so the admin site's content editor can add, change, delete and restore them. `/api/messages` answers the same as before and no longer depends on the database. The status endpoint counts each story once instead of once per language.

Removed the two old story files, which had fallen behind the database, and the script that would have overwritten it with them. The weekly cron job now calls `/api/gallery`, because `/api/messages` no longer opens a database connection.

## 2026-12-30 14:25 — chore(cron): weekly request that keeps the database awake

Atlas pauses a free cluster after 30 days without connections. A Vercel cron job now calls `/api/messages`, which reads from the database, every Monday between 05:00 and 06:00 UTC, so the app doesn't depend on visits to stay online.

## 2026-12-30 14:11 — feat(status): status endpoint for the admin site

`GET /api/status` reports whether MongoDB and Cloudinary answer, the Cloudinary credits used, and the number of stories and photos, so the admin site can show the app without code written for it. It needs `STATUS_TOKEN` and never answers without one. Every check has a 4 second limit and they run together, so a service that hangs doesn't hide the rest. Database storage is left out because MongoDB doesn't report the plan's limit. First tests in the repo: `npm test`.

## 2026-12-30 13:04 — chore(deps): upgrade mongodb to 7.10.1 and patch indirect packages

`mongodb` 6 had a critical published vulnerability that is only fixed in version 7, which needs Node.js 20.19 or newer. `npm audit fix` also updated the indirect packages with known fixes, such as `sharp` and `lodash`. What remains in production is the `postcss` bundled inside Next.js, fixed in Next.js 16.

## 2026-12-30 13:02 — chore(deps): upgrade Next.js to 15.5.31

Next.js 15.4.10 fixed the React Server Components vulnerability but still had other published ones, some of them critical. `eslint-config-next` moves to the same version. No code changes were needed.

## 2026-12-30 12:56 — fix(security): validate uploads, configuration from the environment

The upload endpoint only accepts JPEG images of up to 4 MB, and the gallery only accepts photos from this app's own Cloudinary folder. Before, both passed on whatever a visitor sent. The upload endpoint no longer logs its configuration, and the seed script reads the database connection from `MONGODB_URI` only.

Removed what nothing used: the `/api/stories` route, the two seed scripts that filled its database, and the `resend` package. The README now describes the app as it is.
