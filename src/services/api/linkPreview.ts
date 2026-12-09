import { apiJson } from './http'

/**
 * What a page says about itself, read by the server (`GET /api/link-preview`):
 * its Open Graph title, description and image. A page that can't be read
 * still answers, with only `url` and `domain` — no `final_url` is how the
 * Link card tells an unreachable page from one that simply has no tags.
 */
export type LinkPreview = {
  url: string
  /** Where the request ended up after redirects; absent when it never got there. */
  final_url?: string
  domain: string
  title?: string
  description?: string
  image_url?: string
  site_name?: string
}

export function getLinkPreview(url: string): Promise<LinkPreview> {
  return apiJson<LinkPreview>(
    `/api/link-preview?url=${encodeURIComponent(url)}`,
    'Unable to read the link',
  )
}
