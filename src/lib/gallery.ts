export const GALLERY_FOLDER = "ciao-claudia/gallery";

const JPEG_PREFIX = "data:image/jpeg;base64,";
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

// Cloudinary's uploader treats any string that isn't a data URI as a remote URL
// or a path on the server, so client input is decoded and rebuilt here instead
// of being passed through.
export function parseJpegDataUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith(JPEG_PREFIX)) return null;

  const base64 = value.slice(JPEG_PREFIX.length);
  if (base64.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4) return null;

  const bytes = Buffer.from(base64, "base64");
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return isJpeg ? JPEG_PREFIX + bytes.toString("base64") : null;
}

// Only photos in this app's own Cloudinary folder may be listed in the gallery.
export function isGalleryImageUrl(value: unknown): value is string {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (typeof value !== "string" || !cloudName || !URL.canParse(value)) {
    return false;
  }

  const url = new URL(value);
  return (
    url.href === value &&
    url.origin === "https://res.cloudinary.com" &&
    url.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    url.pathname.includes(`/${GALLERY_FOLDER}/`) &&
    !url.search &&
    !url.hash
  );
}
