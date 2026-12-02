// Post attachments (CON-73 images / CON-75 PDFs / CON-148 video). Mirrors
// `src/models/post_attachment.go` and the `attachmentResponse` /
// `listResponse` wrappers in `src/handlers/post_attachments.go`.

/** One rule failure for an (attachment, platform) pair. */
export type PlatformValidationError = {
  platform: string
  // Empty for post-level rules (count cap, image+PDF mix).
  attachment_id: string
  rule: string
  expected: string
  actual: string
  message: string
  /**
   * The 0-based message of a thread this failure belongs to (CON-284), so the
   * composer can point at the one that is wrong. Absent for whole-post
   * failures and for every post that is not a thread.
   */
  segment?: number
}

export type PostAttachment = {
  id: string
  post_id: string
  position: number
  /**
   * Which message of a threaded post carries this file (CON-284), 0-based.
   *
   * **`null` means the root**, not "unassigned" — R2 made that the server's own
   * reading, so an attachment nobody has moved publishes on message one without
   * this client ever writing an index. That is the ordinary state: the delimited
   * body says where the messages break but cannot say which carries which file,
   * so only a file the author *moves* gets a number.
   *
   * On a post that is not a thread it is always `null`, and the server answers
   * **422** to any attempt to set one there — on the upload and on the PATCH
   * alike. A post leaving the `thread` type keeps whatever indices it had:
   * nothing reads them off an ordinary post, and they are what bring the
   * assignments back if it becomes a thread again.
   *
   * `position` still orders the media *within* a message, so the two are not
   * alternatives: a thread's attachments carry both.
   */
  segment_index: number | null
  mime_type: string
  size_bytes: number
  // Frame size for video, pixel size for images; 0 for PDFs.
  width: number
  height: number
  is_animated: boolean
  // PDFs only; 0 when pdf-service was unavailable at upload time.
  page_count: number
  /**
   * Video only, from the video-service probe (CON-148). `0` and `''` mean
   * "not probed" — video-service was unreachable at finalize — never
   * "zero-length" or "no codec". Anything reading these has to tell the two
   * apart, because an unprobed video also skips the duration rules.
   */
  duration_ms: number
  codec: string
  checksum_sha256: string
  /**
   * The image's accessibility description, published with it on platforms
   * that take one. `''` when there is none. Images only — the server keeps
   * whatever is written on other kinds but never publishes it.
   */
  alt_text: string
  /**
   * `false` while the text is image-service's own description (or empty):
   * generation fills the field only until a person writes in it, and never
   * after. `true` once anyone has saved alt text here.
   */
  alt_text_edited_by_user: boolean
  s3_key: string
  thumbnail_s3_key?: string
  created_by: string
  created_at: string
  /**
   * The original file, as a presigned GET hydrated per response — not stored.
   * Signed against a 10-minute window (CON-547), so two reads inside one
   * window get the same URL and the browser can cache the bytes; it stays
   * valid at least 15 minutes after the read that returned it. Absent when
   * object storage is unconfigured. Never cache these beyond the query's
   * lifetime; refetch instead.
   */
  presigned_url?: string
  /**
   * The small picture of the file, signed like `presigned_url`: a PDF's first
   * page, a video's poster frame, and an image's display copy — at most 800px
   * on the long edge, resized and never cropped, and a still, so an animated
   * GIF's is its first frame (CON-547). An image at or under 800px has none,
   * and neither does one the backfill has not reached, nor a video whose
   * poster render failed; the attachment is valid either way. Draw it through
   * `attachmentDisplayUrl`, which knows the fallbacks.
   */
  thumbnail_url?: string
}

/** An attachment plus the soft pre-check for the post's current platform. */
export type PostAttachmentWithValidation = PostAttachment & {
  platform_validation: PlatformValidationError[]
}

export type AttachmentListResponse = {
  attachments: PostAttachmentWithValidation[]
  /** Post-level rules: count cap, image+PDF mix. */
  platform_validation: PlatformValidationError[]
}

export type AttachmentKind = 'image' | 'pdf' | 'video' | 'other'

/** Mirrors `platforms.AttachmentKind` — the server keys rules off this. */
export function attachmentKind(mimeType: string): AttachmentKind {
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType.startsWith('video/')) return 'video'
  return 'other'
}

/**
 * The URL an `<img>` draws for an attachment in the editor, where every
 * picture is a tile or a feed-sized preview and none needs the original's
 * pixels (CON-548).
 *
 * A PDF and a video only have their thumbnail — a video's own URL is the file,
 * not something an `<img>` can draw. An image prefers its display copy and
 * falls back to the original, which is all a small image or one from before
 * the backfill has. The exception is an animated image: its copy is a still,
 * and the editor is where the author checks the animation, so it draws the
 * original.
 */
export function attachmentDisplayUrl(
  attachment: Pick<
    PostAttachment,
    'mime_type' | 'is_animated' | 'presigned_url' | 'thumbnail_url'
  >,
): string | undefined {
  switch (attachmentKind(attachment.mime_type)) {
    case 'pdf':
    case 'video':
      return attachment.thumbnail_url
    case 'image':
      return attachment.is_animated
        ? attachment.presigned_url
        : (attachment.thumbnail_url ?? attachment.presigned_url)
    case 'other':
      return undefined
  }
}
