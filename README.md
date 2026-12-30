# Ciao Claudia

A small Next.js app, in English and Italian, for Claudia:

- **Stories** (`/chat`): shows random stories from MongoDB. Visitors can send their own, which arrive by email through Formspree.
- **Camera** (`/camera`): takes a photo with Claudia in it, to download or save to the gallery.
- **Gallery** (`/gallery`): the saved photos, stored on Cloudinary and listed in MongoDB.

## Setup

Requires Node.js 20.19 or newer.

```bash
npm install --legacy-peer-deps
```

Create `.env.local` (git ignores it, never commit it):

```bash
MONGODB_URI=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
STATUS_TOKEN=
```

Set the same variables in the hosting settings. `STATUS_TOKEN` is only needed for the status endpoint.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run lint
npm test         # needs Node.js 22.18 or newer
npm run build
npm start
```

The camera only works over HTTPS or on localhost.

## Status endpoint

`GET /api/status`, with the header `Authorization: Bearer <STATUS_TOKEN>`, tells the admin site how the app is doing: MongoDB, Cloudinary and its credits, and the number of stories and photos. Without a `STATUS_TOKEN` set it only answers 503. The answer follows [this format](https://github.com/Tucanico/tucanico-dev/blob/main/docs/status-format.md).

The deployed version comes from Vercel's system environment variables, which must be exposed in the project settings.

## Keeping the database awake

Atlas pauses a free cluster after 30 days without connections. The cron job in `vercel.json` calls `/api/messages` every Monday, which opens one. Vercel only runs it on the production deployment.

## Stories

The stories live in `claudiate-en.json` and `claudiate-it.json`. To load them into the database:

```bash
npm run populate-bilingual
```

This deletes every story in the database that `MONGODB_URI` points to, then inserts the ones from the two files.
