export type PreviewAuthor = {
  name: string | null
  /** LinkedIn's headline, Facebook's nothing, Instagram's nothing. */
  subtitle?: string | null
  username?: string | null
  avatarUrl?: string | null
}

/**
 * One tile in a card's media block.
 *
 * A video arrives as its poster frame — the same still the networks show
 * before playback — so `url` is a picture either way. `kind` is what stops the
 * card from *presenting* it as a picture: without it a video reads as an image
 * post, which is the wrong answer to "what will this look like".
 */
export type PreviewMediaItem = {
  /**
   * The attachment's id — what a list keys the tile on. Never the URL: it is
   * re-signed every window, and a key on it would remount the image.
   */
  id: string
  url: string
  kind: 'image' | 'video'
  /**
   * Probed length, in milliseconds. `0` means the probe never ran (video
   * service unreachable — see `docs/technical-decisions.md#video-ingest`),
   * never a zero-length video, so the badge is omitted rather than showing
   * "0:00".
   */
  durationMs: number
  /**
   * The file's stored pixel size, so a tile drawn at its own shape reserves it
   * before the picture arrives. `0` when unknown.
   */
  width: number
  height: number
}

/**
 * One post of a thread, as a card draws it (CON-284).
 *
 * Its own media, not the post's: on a chain each part carries its own files.
 * And what is wrong with it worded by the panel, off the plan's verdicts
 * rather than anything the card works out: the server's per-post errors
 * decide length, so the card, the editor's seams and the Checks row never
 * disagree about which post is too long (CON-556/557).
 */
export type PreviewSequenceItem = {
  text: string
  media: PreviewMediaItem[]
  /** "Too long · 304 / 280" and the like; empty when nothing is wrong. */
  problems: string[]
}

/**
 * Networks whose `story` post type is the fullscreen kind `StoryPreview` can
 * draw. One list feeds both the panel's membership check and the prop union,
 * so a new story network is one edit here rather than a set, a type and a
 * cast to keep in step.
 */
export const STORY_NETWORKS = ['instagram', 'facebook'] as const
export type StoryNetwork = (typeof STORY_NETWORKS)[number]

/** What every platform preview needs. Platform-specific extras go on top. */
export type PreviewProps = {
  /** Already flattened out of Markdown — see `lib/socialText.ts`. */
  text: string
  /**
   * The post's title. Only rendered where the platform publishes one
   * (YouTube); elsewhere it is Ogen's internal name for the post and the
   * panel's notes say so.
   */
  title: string
  media: PreviewMediaItem[]
  /**
   * The post type's slug (`reel`, `short`, `thread`, `story`, `image-post`).
   *
   * Most types are the same feed card and ignore this. It exists for the ones
   * that are not: it decides the frame (a Reel is 9:16 where a feed image is
   * square), and it marks the types that are not a feed card at all — a story
   * is fullscreen and captionless, a thread is several posts.
   */
  postType: string
  author: PreviewAuthor
  /** "Just now", "in 3 days" — whatever the post's schedule makes true. */
  timeLabel: string
  /**
   * The platform's character ceiling, resolved from the API (CON-91), or
   * `null` while it is still loading or where the network has none.
   *
   * Passed down rather than looked up per network: it used to be a constant
   * beside the folds, and a card carrying its own copy of the number is how
   * the preview and the Validations panel come to disagree about whether the
   * same post fits.
   */
  charLimit?: number | null
  /**
   * The posts of a thread, when the post is one (CON-284) — the server's own
   * split. A card that receives this draws exactly these posts and their
   * media, and never the whole-body `text`.
   */
  sequence?: PreviewSequenceItem[]
  /** The thread's post the editor's caret is in, tinted on the card. */
  current?: number | null
  /** Puts the editor's caret in a post of the thread (CON-557). */
  onSelectPost?: (index: number) => void
  /**
   * Draw the thread as most readers meet it: the first post alone, and what
   * the network shows under it to open the rest (CON-557's P2).
   */
  feed?: { replies: number } | null
  /**
   * The body as the author wrote it — for a network that keeps formatting
   * (Telegram) rather than receiving `text`'s flattened copy.
   */
  markdown?: string
  /** A Telegram post's chat and switches (CON-592). */
  telegram?: TelegramPreviewContext
  /** A pin's board and destination link (CON-591). */
  pinterest?: PinterestPreviewContext
}

export type PinterestPreviewContext = {
  boardName?: string
  link?: string
  /** A Video Pin's chosen cover: the video and the moment in it. */
  coverFrame?: { src: string; ms: number }
}

export type TelegramPreviewContext = {
  chatType?: 'channel' | 'group' | 'supergroup'
  silent: boolean
  linkPreview: boolean
  /** The forum topic of a supergroup post; absent for General. */
  topic?: { id: number; name: string }
}
