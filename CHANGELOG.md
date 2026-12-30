# Changelog

## 2026-12-30 12:56 — fix(security): validate uploads, configuration from the environment

The upload endpoint only accepts JPEG images of up to 4 MB, and the gallery only accepts photos from this app's own Cloudinary folder. Before, both passed on whatever a visitor sent. The upload endpoint no longer logs its configuration, and the seed script reads the database connection from `MONGODB_URI` only.

Removed what nothing used: the `/api/stories` route, the two seed scripts that filled its database, and the `resend` package. The README now describes the app as it is.
