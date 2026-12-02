import { describe, expect, it } from 'vitest'
import { attachmentDisplayUrl } from './attachments'

const ORIGINAL = 'https://bucket.test/original'
const COPY = 'https://bucket.test/original.thumb'

function file(
  mime_type: string,
  extra: { is_animated?: boolean; thumbnail_url?: string } = {},
) {
  return {
    mime_type,
    is_animated: false,
    presigned_url: ORIGINAL,
    ...extra,
  }
}

describe('attachmentDisplayUrl', () => {
  it('draws an image from its display copy', () => {
    expect(
      attachmentDisplayUrl(file('image/jpeg', { thumbnail_url: COPY })),
    ).toBe(COPY)
  })

  it('falls back to the original when an image has no copy', () => {
    // At or under 800px, or not reached by the backfill yet.
    expect(attachmentDisplayUrl(file('image/png'))).toBe(ORIGINAL)
  })

  it('draws an animated image from the original, which still moves', () => {
    expect(
      attachmentDisplayUrl(
        file('image/gif', { is_animated: true, thumbnail_url: COPY }),
      ),
    ).toBe(ORIGINAL)
  })

  it('draws a PDF or a video only from its thumbnail', () => {
    expect(
      attachmentDisplayUrl(file('application/pdf', { thumbnail_url: COPY })),
    ).toBe(COPY)
    expect(
      attachmentDisplayUrl(file('video/mp4', { thumbnail_url: COPY })),
    ).toBe(COPY)
    // A video's own URL is the file, which an <img> cannot draw.
    expect(attachmentDisplayUrl(file('video/mp4'))).toBeUndefined()
  })

  it('draws nothing for a kind it does not know', () => {
    expect(attachmentDisplayUrl(file('application/zip'))).toBeUndefined()
  })
})
