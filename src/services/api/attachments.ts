import type {
  AttachmentListResponse,
  PostAttachmentWithValidation,
} from '@/types/attachments'
import { apiUrl, workspaceHeader } from './base'
import { apiJson, apiVoid } from './http'
import { putToStorage } from './storageUpload'

const base = (postId: string) => `/api/posts/${postId}/attachments`

export function listAttachments(
  postId: string,
): Promise<AttachmentListResponse> {
  return apiJson<AttachmentListResponse>(
    base(postId),
    'Unable to fetch attachments',
  )
}

type UploadOptions = {
  onProgress?: (percent: number) => void
  signal?: AbortSignal
  /**
   * Which message of a thread the file lands on (CON-284), 0-based.
   *
   * Omit for an ordinary post — the server answers **422** to a `segment_index`
   * on one, so this may only be set when the post's type is already `thread`.
   * Omitting it on a *thread* is fine too, and is the usual case: R2 reads a
   * NULL index as the root message, so a file uploaded without one publishes on
   * message one rather than failing the gate for want of a number the author
   * was never asked for.
   */
  segmentIndex?: number
}

/**
 * Uploads one image or PDF under the `file` field. Uses XMLHttpRequest, not
 * fetch, so transfer progress can be reported (same reason as
 * `services/api/uploads.ts`). The server sniffs the real MIME — the `accept`
 * attribute and our client-side checks are convenience only.
 */
export function uploadAttachment(
  postId: string,
  file: File,
  opts: UploadOptions = {},
): Promise<PostAttachmentWithValidation> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', file)
    // A multipart field rather than a query parameter, and only when there is
    // one: the handler parses `segment_index` off the form and refuses a
    // non-thread post that sends any value at all, so an empty string would be
    // a 400 rather than a no-op.
    if (opts.segmentIndex != null) {
      form.append('segment_index', String(opts.segmentIndex))
    }

    const xhr = new XMLHttpRequest()
    xhr.open('POST', apiUrl(base(postId)), true)
    xhr.withCredentials = true
    xhr.responseType = 'json'
    // Same workspace as the post it attaches to (CON-147). After `open`,
    // which is the only place `setRequestHeader` may be called.
    for (const [key, value] of Object.entries(workspaceHeader(base(postId)))) {
      xhr.setRequestHeader(key, value)
    }
    // A stalled connection fires none of onload/onerror/onabort, and an
    // unsettled promise leaves the pending tile stuck forever. Generous on
    // purpose: this bounds the whole request, and a legitimate large upload
    // on a slow link is slow, not stuck.
    xhr.timeout = 5 * 60_000

    if (opts.onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          opts.onProgress?.(Math.round((e.loaded / e.total) * 100))
        }
      }
    }

    xhr.onload = () => {
      const body = xhr.response as
        (PostAttachmentWithValidation & { error?: string }) | null
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(body?.error || `Unable to upload ${file.name}`))
        return
      }
      if (!body?.id) {
        reject(new Error('Server returned no attachment'))
        return
      }
      resolve(body)
    }

    xhr.onerror = () => reject(new Error('Network error during upload'))
    xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))
    xhr.ontimeout = () => reject(new Error(`Upload of ${file.name} timed out`))

    if (opts.signal) {
      if (opts.signal.aborted) {
        xhr.abort()
        return
      }
      opts.signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }

    xhr.send(form)
  })
}

type PresignedUpload = {
  upload_url: string
  s3_key: string
  /** Seconds the PUT URL stays valid — 30 minutes at the time of writing. */
  expires_in: number
}

/**
 * Uploads one video (CON-148). Three steps, because video does not go through
 * the API process at all:
 *
 *   1. `presign`  — declare the file; get a short-lived PUT URL and the key.
 *   2. PUT        — the bytes go straight to object storage.
 *   3. `finalize` — the server heads the object, probes it via video-service,
 *                   validates it and persists the attachment row.
 *
 * The response of step 3 is the same `attachmentResponse` an image upload
 * returns, so callers can treat the two interchangeably once it lands.
 *
 * Progress is reported against the PUT alone: it is the only step that moves
 * real bytes, and presign/finalize are single round-trips.
 */
export async function uploadVideoAttachment(
  postId: string,
  file: File,
  opts: UploadOptions = {},
): Promise<PostAttachmentWithValidation> {
  const presigned = await apiJson<PresignedUpload>(
    `${base(postId)}/presign`,
    `Unable to start the upload of ${file.name}`,
    {
      method: 'POST',
      body: {
        filename: file.name,
        content_type: file.type,
        size_bytes: file.size,
      },
    },
  )

  await putToStorage(presigned.upload_url, file, {
    // The Content-Type is part of what the signature covers, so it must be
    // the one presign was told.
    headers: file.type ? { 'Content-Type': file.type } : {},
    onProgress: opts.onProgress,
    signal: opts.signal,
  })

  // No alt_text: the media card has no field for it on upload, and the
  // attachment PATCH is where it gets set. Sending '' matches the image path.
  return apiJson<PostAttachmentWithValidation>(
    `${base(postId)}/finalize`,
    `Unable to finalize ${file.name}`,
    {
      method: 'POST',
      body: {
        s3_key: presigned.s3_key,
        alt_text: '',
        // Omitted rather than sent as null on an ordinary post — same rule as
        // the multipart path: the server reads presence, not value.
        ...(opts.segmentIndex != null
          ? { segment_index: opts.segmentIndex }
          : {}),
      },
    },
  )
}

/**
 * Attaches an image already in the content bank to the post (CON-290), without
 * the bytes passing through the browser.
 *
 * The server copies the bank's original into an object the attachment owns —
 * EXIF-stripped on the way, as a direct upload is — so deleting the asset later
 * leaves the post intact. The response is the same `attachmentResponse` an
 * upload returns, `platform_validation` included.
 *
 * `alt_text` is deliberately never sent. Omitted, the asset's alt text *and*
 * whether a person wrote it carry over; sent, the server would mark it as
 * edited by the user, promoting a generated description to a written one.
 *
 * The refusals are typed, which is why this is `apiJson` rather than the
 * upload's XHR: 402 when the copy would cross `media_storage_bytes`, 409 while
 * the post is scheduled or published (CON-251), 422 for an asset that is not an
 * image, and the image-service codes (`invalid_file`, …) an upload gets.
 */
export function attachFromAsset(
  postId: string,
  assetId: string,
): Promise<PostAttachmentWithValidation> {
  return apiJson<PostAttachmentWithValidation>(
    `${base(postId)}/from-asset`,
    'Unable to add this image',
    { method: 'POST', body: { asset_id: assetId } },
  )
}

/**
 * Moves one attachment onto a different message of a thread, or takes it off
 * the chain entirely with `null` (CON-284).
 *
 * Presence-aware on the server (`Optional[int]`), which is why this is its own
 * call rather than a field on `reorderAttachment`: sending `position` and
 * `segment_index` together would make every reorder restate an assignment it
 * was not asked to change. The two are independent — `position` orders media
 * *within* a message — so they are written independently.
 *
 * **422 on a post that is not a `thread`**, for any non-null value. Clearing to
 * `null` is allowed there, which is what makes a demoted thread tidy-able; but
 * a stale index on an ordinary post is harmless (the publish gate only reads
 * them for threads), so nothing sweeps them, and promoting a post back to
 * `thread` finds its old assignments still in place.
 *
 * On a thread, `null` is not "no message" — it is the root (CON-284 R2). So
 * this is a two-way move rather than an assign-and-clear: sending `null` puts
 * the file back on message one, which is where an unassigned file was
 * publishing all along.
 */
export function setAttachmentSegment(
  postId: string,
  attachmentId: string,
  segmentIndex: number | null,
): Promise<PostAttachmentWithValidation> {
  return apiJson<PostAttachmentWithValidation>(
    `${base(postId)}/${attachmentId}`,
    "Couldn't move this file to another post",
    { method: 'PATCH', body: { segment_index: segmentIndex } },
  )
}

/**
 * Sets one attachment's alt text. Its own call for the same reason as
 * `setAttachmentSegment`: the PATCH is presence-aware, and sending `alt_text`
 * also marks the text as written by a person, so generation never replaces it
 * afterwards. An empty string clears it — and still counts as written.
 *
 * 400 past the global ceiling (2000 characters). The platform's own, usually
 * lower, cap comes back as a `max_alt_text_chars` entry in
 * `platform_validation` rather than a refusal.
 */
export function setAttachmentAltText(
  postId: string,
  attachmentId: string,
  altText: string,
): Promise<PostAttachmentWithValidation> {
  return apiJson<PostAttachmentWithValidation>(
    `${base(postId)}/${attachmentId}`,
    'Unable to save alt text',
    { method: 'PATCH', body: { alt_text: altText } },
  )
}

/**
 * Sets one attachment's `position`. The server writes the value verbatim —
 * it neither swaps nor re-packs the siblings (`UpdatePosition` in
 * `src/repository/post_attachments.go`) — and `post_attachments` carries a
 * `UNIQUE (post_id, position)` constraint, so writing a position a sibling
 * already holds fails with a 500 (SQLSTATE 23505).
 *
 * The caller therefore owns the whole ordering AND must keep it collision-
 * free at every step: renumber the list into a block above the current max
 * rather than into 0..n-1. See `usePostAttachments.reorder`.
 */
export function reorderAttachment(
  postId: string,
  attachmentId: string,
  position: number,
): Promise<PostAttachmentWithValidation> {
  return apiJson<PostAttachmentWithValidation>(
    `${base(postId)}/${attachmentId}`,
    'Unable to reorder attachment',
    { method: 'PATCH', body: { position } },
  )
}

/**
 * Crops an image to a 2:3 rectangle in its own pixels (CON-590) and returns
 * the attachment that replaces it: same place, segment and alt text, a new
 * id. 422 `bad_rect` for a rectangle that isn't 2:3 or leaves the image, 409
 * once the post is submitted.
 */
export function cropAttachment(
  postId: string,
  attachmentId: string,
  rect: { x: number; y: number; width: number; height: number },
): Promise<PostAttachmentWithValidation> {
  return apiJson<PostAttachmentWithValidation>(
    `${base(postId)}/${attachmentId}/crop`,
    'Unable to crop the image',
    { method: 'POST', body: rect },
  )
}

export function deleteAttachment(
  postId: string,
  attachmentId: string,
): Promise<void> {
  return apiVoid(
    `${base(postId)}/${attachmentId}`,
    'Unable to delete attachment',
    {
      method: 'DELETE',
    },
  )
}
