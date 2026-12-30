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
```

Set the same four variables in the hosting settings.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run lint
npm run build
npm start
```

The camera only works over HTTPS or on localhost.

## Stories

The stories live in `claudiate-en.json` and `claudiate-it.json`. To load them into the database:

```bash
npm run populate-bilingual
```

This deletes every story in the database that `MONGODB_URI` points to, then inserts the ones from the two files.
