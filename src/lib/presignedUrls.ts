/**
 * Presigned GET URLs stay valid at least 15 minutes after the response that
 * carried them (`PresignedURLTTL` in the Go handler). Post attachments and
 * covers are signed against a 10-minute window (CON-547), so the URL itself
 * changes only once per window and a refetch inside it is a browser cache hit.
 * Anything that renders one — an attachment's thumbnail, a post's `cover_url`
 * — refetches comfortably inside the validity, so an image in a long session
 * never starts 403-ing.
 */
export const PRESIGN_REFRESH_MS = 10 * 60 * 1000
