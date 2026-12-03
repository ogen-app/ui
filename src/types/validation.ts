// Per-post-type structural rules, served by
// `GET /api/platforms/:id/post-type-rules`. Mirrors
// `platforms.PostTypeRuleView` in `src/platforms/post_types.go`.

export type ResolvedPostTypeRule = {
  requires_content: boolean
  /** Attachment kinds the type accepts; empty means "no kind restriction". */
  allowed_kinds: string[]
  min_attachments: number
  /** `null` means unbounded by this rule (the platform cap still applies). */
  max_attachments: number | null
  /**
   * Body-text ceiling for this post type, already resolved by the server from
   * the platform's `text_constraints` (per-post-type override, else the
   * platform default). `null` means unbounded — show no cap.
   *
   * Counted in Unicode code points, matching the server-side check.
   */
  max_content_chars: number | null
  /**
   * This type publishes as an ordered list of messages rather than one body
   * (CON-284 — the `thread` type on X and Threads). `max_content_chars` then
   * carries the **per-message** ceiling, not a whole-post one.
   *
   * This is the answer to "does this post publish as a chain", and it replaced
   * a hard-coded set of Zernio platform ids we used to keep here. The server
   * knows which platforms took the slug — it is the thing that added it to
   * Threads — so asking it means a third network needs no client release.
   */
  segmented: boolean
  /**
   * The most posts a thread may have (Harbor's `max_thread_segments`), on the
   * segmented type only; `null` or absent on every other (CON-553).
   */
  max_segments?: number | null
}

export type PostTypeRuleView = {
  slug: string
  label: string
  /**
   * The platform accepts the slug but Ogen enforces no structural rules
   * (live-video, event, …). `rule` is null for these.
   */
  whitelist_only: boolean
  rule: ResolvedPostTypeRule | null
  /**
   * The first-comment ceiling for this post type (CON-360), in the same
   * flattened visible length the body is counted in. `0` means the type takes
   * no first comment — X, stories, a LinkedIn article — and the composer hides
   * the field. Beside `rule` rather than in it, so a whitelist-only type
   * carries it too.
   */
  max_first_comment_chars: number
}
