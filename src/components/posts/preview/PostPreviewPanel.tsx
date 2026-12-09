import { useMemo, useState, type JSX, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RailPanel } from '@/components/page-primitives/RailPanel'
import { usePublishingAccount } from '@/hooks/usePublishingAccount.ts'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { getPlatformMedia } from '@/lib/platformMedia.ts'
import { relativeTime } from '@/lib/relativeTime.ts'
import { counted, formatNumber } from '@/lib/intl'
import { useCharLimit } from '@/hooks/useCharLimit'
import { cn } from '@/lib/styles'
import { charCount, markdownToSocialText } from '@/lib/socialText.ts'
import {
  hasThreadBreaks,
  SEQUENCE_SLUG,
  type ThreadPlan,
} from '@/lib/threadSequence'
import {
  attachmentDisplayUrl,
  attachmentKind,
  type PostAttachmentWithValidation,
} from '@/types/attachments'
import type { Post } from '@/types/posts'
import { FacebookPreview } from './FacebookPreview.tsx'
import { InstagramPreview } from './InstagramPreview.tsx'
import { LinkedInPreview } from './LinkedInPreview.tsx'
import { ShortsPreview } from './ShortsPreview.tsx'
import { StoryPreview } from './StoryPreview.tsx'
import { ThreadsPreview } from './ThreadsPreview.tsx'
import { TwitterPreview } from './TwitterPreview.tsx'
import { YouTubePreview } from './YouTubePreview.tsx'
import { TelegramPreview } from './TelegramPreview.tsx'
import { PinterestPreview } from './PinterestPreview.tsx'
import { PINTEREST } from '@/lib/pinterest'
import { publishedLength, TELEGRAM } from '@/lib/telegramText'
import {
  STORY_NETWORKS,
  type PinterestPreviewContext,
  type PreviewMediaItem,
  type PreviewProps,
  type StoryNetwork,
} from './types.ts'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { Segmented } from '@/components/ui/segmented'
import { Skeleton } from '@/components/ui/skeleton'
import { TextButton } from '@/components/ui/text-button'

/**
 * A card per platform Ogen publishes to. Anything without an entry falls
 * through to a stub, which is now only reachable by a post pointing at a
 * platform we no longer offer.
 */
const RENDERERS: Record<string, (props: PreviewProps) => JSX.Element> = {
  linkedin: LinkedInPreview,
  facebook: FacebookPreview,
  instagram: InstagramPreview,
  twitter: TwitterPreview,
  threads: ThreadsPreview,
  youtube: YouTubePreview,
  telegram: TelegramPreview,
  pinterest: PinterestPreview,
}

/**
 * How many *images* the card puts in the feed before collapsing the rest
 * behind a "+N" tile. Only the grid networks are listed: Instagram and
 * Threads draw every slide, because a carousel is not a truncation, and on
 * YouTube the video is the page rather than a gallery.
 *
 * Images only, on purpose. A video is one video — "1 of 4 shown" is a
 * statement about a gallery, and applying it to a video post would invent a
 * truncation that never happened.
 */
const FEED_TILES: Record<string, number> = {
  linkedin: 4,
  facebook: 4,
  twitter: 4,
}

/** Networks whose multi-image card is a swipeable carousel, not a grid. */
const CAROUSEL_NETWORKS = new Set(['instagram', 'threads'])

/**
 * Networks whose `thread` post type chains several per-limit posts. Zernio
 * takes the same `threadItems` on both (CON-196).
 */
const THREAD_NETWORKS = new Set(['twitter', 'threads'])

/**
 * Attachments as feed tiles. PDFs are dropped — the networks treat them as
 * documents (LinkedIn turns one into a slide carousel), so they are counted
 * for the notes but never rendered as pictures.
 *
 * Each tile draws `attachmentDisplayUrl`: a video its poster frame, an image
 * its display copy — a feed tile is narrower than the copy's 800px — or the
 * original when it has none or is animated. That is absent when object
 * storage is unconfigured, or when a video's poster render never ran; there
 * is nothing to show for those, so they are reported in the notes rather
 * than rendered.
 */
function toPreviewMedia(
  list: PostAttachmentWithValidation[],
): PreviewMediaItem[] {
  return list.flatMap<PreviewMediaItem>((a) => {
    const kind = attachmentKind(a.mime_type)
    if (kind !== 'image' && kind !== 'video') return []
    const url = attachmentDisplayUrl(a)
    if (!url) return []
    return [
      {
        id: a.id,
        url,
        kind,
        durationMs: a.duration_ms,
        width: a.width,
        height: a.height,
      },
    ]
  })
}

/**
 * "Preview" for the right sidebar: the post as its platform will render it.
 *
 * Approximate by construction — the networks change their feeds without
 * telling anyone, and we cannot know the viewer's device — so this is here to
 * answer the questions the editor cannot: where the text folds, which image
 * leads, and what happens to formatting the platform does not support.
 */
export function PostPreviewPanel({
  doc,
  postType: postTypeProp,
  attachments,
  sequence,
  onRetry,
  currentPost = null,
  onSelectPost,
  onClose,
  pinterest,
}: {
  /** A pin's board and link, resolved by the editor (CON-591). */
  pinterest?: PinterestPreviewContext
  doc: Post
  /**
   * The format to preview as, when it is not the one on the record. An
   * automatic post carries no slug and the route resolves one from the body
   * and the files (`lib/postTypeAuto`) — previewing such a post as a plain feed
   * card would show a Story or a Short as something it is not. Defaults to the
   * post's own type, which is what every caller but the editor passes.
   */
  postType?: string
  /**
   * Passed in rather than fetched: the route already holds the one
   * `usePostMedia` instance, and these carry presigned URLs that the query
   * refreshes on a timer — reading them from anywhere else risks a second,
   * separately-expiring copy.
   */
  attachments: PostAttachmentWithValidation[]
  /**
   * The chain a thread publishes as, when the post is one (CON-284). Passed in
   * rather than worked out here for the same reason the attachments are: the
   * editor owns the one plan, and a second one derived from the same body
   * could still disagree about the ceiling it was cut to while that ceiling is
   * loading.
   */
  sequence?: ThreadPlan<PostAttachmentWithValidation>
  /** Asks for the thread's split again, after the request failed. */
  onRetry?: () => void
  /** The thread's post the editor's caret is in (CON-557). */
  currentPost?: number | null
  /** Puts the editor's caret in a post of the thread. */
  onSelectPost?: (index: number) => void
  onClose?: () => void
}) {
  const { t } = useTranslation()
  const platform = usePlatformCatalog().resolve(doc.platform_id)
  // Renders as the account the post actually publishes as — including a
  // disconnected one on a post that already went out, which is the only
  // honest byline for it.
  const author = usePublishingAccount(
    doc.platform_id,
    doc.social_account_id,
    doc.social_account,
  )

  const text = useMemo(() => markdownToSocialText(doc.content), [doc.content])

  // Images and video reach a feed card; video as its poster frame, which is
  // what the networks show before playback anyway. PDFs are attachments the
  // networks treat as documents (LinkedIn turns one into a slide carousel),
  // so they are counted for the notes but never rendered as pictures.
  const { media, pdfCount, missingImages, missingPosters } = useMemo(() => {
    const ordered = [...attachments].sort((a, b) => a.position - b.position)
    const pictures = ordered.filter((a) => {
      const kind = attachmentKind(a.mime_type)
      return kind === 'image' || kind === 'video'
    })
    return {
      media: toPreviewMedia(ordered),
      pdfCount: ordered.filter((a) => attachmentKind(a.mime_type) === 'pdf')
        .length,
      // Counted apart because they mean different things: an image with no
      // link is storage misconfigured, a video with no poster is the render
      // that never ran. Telling the user to check object storage when the
      // video service is what is down sends them to the wrong place.
      missingImages: pictures.filter(
        (a) =>
          attachmentKind(a.mime_type) !== 'video' && !attachmentDisplayUrl(a),
      ).length,
      missingPosters: pictures.filter(
        (a) =>
          attachmentKind(a.mime_type) === 'video' && !attachmentDisplayUrl(a),
      ).length,
    }
  }, [attachments])

  // The feed timestamp reads from the schedule when there is one — seeing
  // "in 3 days" on the card is a cheap confirmation that the date is right.
  // Once published, when it actually went out is the truer answer, and both
  // fields are set by then.
  const timeLabel =
    relativeTime(
      doc.published_at ?? doc.scheduled_at,
      new Date(),
      undefined,
      t('posts.preview.justNow'),
    ) ?? t('posts.preview.justNow')

  /* No subtitle: LinkedIn's second line is the page's own headline, which we
     do not have. The campaign name went there first and read as if it were
     public — it never is. */
  const previewAuthor = {
    name: author.name,
    username: author.username,
    avatarUrl: author.avatarUrl,
  }

  const Renderer = platform ? RENDERERS[platform.zernioId] : undefined
  const isTelegram = platform?.zernioId === TELEGRAM
  const options = doc.platform_options
  const telegram = isTelegram
    ? {
        chatType: author.account?.chat_type,
        silent: options?.disable_notification ?? false,
        linkPreview: options?.link_preview ?? true,
        topic: options?.message_thread_id
          ? {
              id: options.message_thread_id,
              name:
                options.message_thread_name ||
                t('telegram.selector.topicName', {
                  id: options.message_thread_id,
                }),
            }
          : undefined,
      }
    : undefined
  // The same server-resolved ceiling the Validations panel measures against,
  // so the two never disagree about whether the copy fits (CON-91). It
  // replaced a hard-coded per-network max that lived beside the folds.
  const {
    limit,
    titleLimit,
    ready: limitsReady,
  } = useCharLimit(doc.platform_id, postTypeProp ?? doc.platform_post_type)

  // Two post types are not a feed card at all, and previewing them as one
  // said something untrue: a story publishes no caption, and a thread's
  // character limit is per post rather than for the whole text.
  const postType = postTypeProp ?? doc.platform_post_type
  const isStory =
    postType === 'story' &&
    !!platform &&
    (STORY_NETWORKS as readonly string[]).includes(platform.zernioId)
  // A Short is the third: fullscreen vertical with its chrome laid over the
  // video, nothing like the watch page it used to borrow (CON-169).
  const isShort = postType === 'short' && platform?.zernioId === 'youtube'
  const isThread =
    postType === 'thread' &&
    !!platform &&
    THREAD_NETWORKS.has(platform.zernioId)

  // The chain the cards draw: each post's own words and its own files. Built
  // here rather than in the cards because the presigned URLs live on this
  // side, and there is one owner of them by design.
  const previewSequence = useMemo(() => {
    if (!sequence || sequence.state !== 'ready') return undefined
    const ceiling = sequence.charLimit
    return sequence.posts.map((post) => {
      // Worded here, off the plan's verdicts — the same ones the editor's
      // seams and the Checks row read — so the three say the same thing.
      const problems: string[] = []
      if (post.issues.includes('too-long')) {
        problems.push(
          ceiling === null
            ? t('posts.sequence.preview.tooLongNoLimit')
            : t('posts.sequence.preview.tooLong', {
                length: formatNumber(post.count),
                limit: formatNumber(ceiling),
              }),
        )
      }
      if (post.issues.includes('too-many-images')) {
        problems.push(t('posts.sequence.preview.tooManyImages'))
      }
      if (post.issues.includes('too-many-videos')) {
        problems.push(t('posts.sequence.preview.tooManyVideos'))
      }
      if (post.runt) problems.push(t('posts.sequence.preview.runt'))
      return {
        // Already flattened: the segments arrive from the server as the
        // Markdown the author typed, and `planThread` runs each through
        // `markdownToSocialText` on the way out — so this is plain text, cut
        // where the server cut it.
        text: post.text,
        media: toPreviewMedia(post.attachments),
        problems,
      }
    })
  }, [sequence, t])

  // The whole thread, or the thread as most readers meet it: its first post
  // and the network's way into the rest (CON-557's P2). A choice for this
  // look at the post, so it is the panel's and not remembered.
  const [view, setView] = useState<'whole' | 'feed'>('whole')
  const inFeed =
    view === 'feed' && !!previewSequence && previewSequence.length > 1

  // The platform's own ceiling on images in one post. Anything past it cannot
  // publish, so the card is drawn from the images that can — otherwise the
  // preview would promise a slide the network will drop. Videos ride along:
  // the image cap is about images, and the video rules live server-side
  // (`video_constraints`), enforced by the Validations panel.
  const imageCap =
    getPlatformMedia(platform?.zernioId ?? '').image?.maxPerPost ?? null
  const publishable = useMemo(() => {
    if (imageCap === null) return media
    let images = 0
    return media.filter((m) => m.kind !== 'image' || ++images <= imageCap)
  }, [media, imageCap])
  const imageCount = media.filter((m) => m.kind === 'image').length
  const videoCount = media.filter((m) => m.kind === 'video').length
  const feedTiles = platform ? FEED_TILES[platform.zernioId] : undefined
  // Not a carousel when the post is a chain, however many files it holds: a
  // sequence's images are spread across its posts, one or two each, and
  // calling that "a carousel" describes a card the network will never draw.
  const carousel =
    !isStory &&
    !previewSequence &&
    !!platform &&
    CAROUSEL_NETWORKS.has(platform.zernioId) &&
    publishable.length > 1

  return (
    <RailPanel
      title={t('posts.preview.title')}
      onClose={onClose}
      className="h-full"
    >
      {/* The platform gets its own line rather than riding the title: it is
          what the card below *is*, not a qualifier on the panel's name. */}
      {platform && (
        <div className="flex items-center gap-2">
          <platform.icon
            size={20}
            weight="fill"
            color={platform.color}
            aria-hidden
          />
          <span className="text-sm text-secondary-foreground">
            {platform.name}
          </span>
        </div>
      )}

      {!platform ? (
        // A thread is split for a platform, so with none it says which two
        // would split it — and so does an automatic post whose dividers will
        // make it one. Any other post has nothing thread-shaped to wait for.
        <Placeholder>
          {t(
            postType === SEQUENCE_SLUG ||
              (!doc.platform_post_type && hasThreadBreaks(doc.content))
              ? 'posts.sequence.splitNoPlatform'
              : 'posts.preview.noPlatform',
          )}
        </Placeholder>
      ) : !Renderer ? (
        <Note>
          {t('posts.preview.noRenderer', { platform: platform.name })}
        </Note>
      ) : (
        <>
          {isThread && sequence && sequence.state !== 'ready' ? (
            <ThreadWaiting
              state={sequence.state}
              expected={doc.thread_segments?.length ?? 0}
              onRetry={onRetry}
            />
          ) : isStory ? (
            <StoryPreview
              text={text}
              title={doc.title}
              media={publishable}
              author={previewAuthor}
              timeLabel={timeLabel}
              postType={postType}
              network={platform.zernioId as StoryNetwork}
            />
          ) : isShort ? (
            <ShortsPreview
              text={text}
              title={doc.title}
              media={publishable}
              author={previewAuthor}
              timeLabel={timeLabel}
              postType={postType}
            />
          ) : (
            <>
              {/* The last split that came back, while asking about the
                  current body failed: drawn, dimmed, and said to be old. */}
              {sequence?.outdated && (
                <p className="text-xs text-warning">
                  {t('posts.sequence.splitOutdated')}{' '}
                  {onRetry && (
                    <TextButton onClick={onRetry}>
                      {t('posts.sequence.retry')}
                    </TextButton>
                  )}
                </p>
              )}
              {previewSequence && previewSequence.length > 1 && (
                <Segmented
                  size="sm"
                  value={view}
                  onChange={setView}
                  aria-label={t('posts.sequence.preview.viewLabel')}
                  options={[
                    {
                      value: 'whole',
                      label: t('posts.sequence.preview.wholeThread'),
                    },
                    {
                      value: 'feed',
                      label: t('posts.sequence.preview.inFeed'),
                    },
                  ]}
                />
              )}
              <div className={cn(sequence?.outdated && 'opacity-50')}>
                <Renderer
                  text={text}
                  title={doc.title}
                  media={publishable}
                  author={previewAuthor}
                  timeLabel={timeLabel}
                  postType={postType}
                  charLimit={limit}
                  markdown={doc.content}
                  telegram={telegram}
                  pinterest={pinterest}
                  sequence={previewSequence}
                  current={currentPost}
                  onSelectPost={onSelectPost}
                  feed={
                    inFeed
                      ? { replies: (previewSequence?.length ?? 1) - 1 }
                      : null
                  }
                />
              </div>
            </>
          )}

          <Notes
            platformName={platform.name}
            title={doc.title}
            publishesTitle={limitsReady && titleLimit !== null}
            markdown={doc.content}
            text={text}
            imageCount={imageCount}
            videoCount={videoCount}
            pdfCount={pdfCount}
            missingImages={missingImages}
            missingPosters={missingPosters}
            imageCap={imageCap}
            feedTiles={feedTiles}
            carousel={carousel}
            story={isStory}
            thread={isThread}
            sequence={!!sequence}
            drawn={!!previewSequence && previewSequence.length > 0}
            max={limit}
            accountConnected={author.connected}
            zernioId={platform.zernioId}
            group={
              telegram?.chatType === 'group' ||
              telegram?.chatType === 'supergroup'
            }
          />
        </>
      )}
    </RailPanel>
  )
}

/**
 * What the preview did to the post to produce the card above.
 *
 * Every line here is a difference between what the user typed and what
 * publishes — the things a faithful-looking card would otherwise hide.
 */
function Notes({
  platformName,
  title,
  publishesTitle,
  markdown,
  text,
  sequence,
  drawn,
  imageCount,
  videoCount,
  pdfCount,
  missingImages,
  missingPosters,
  imageCap,
  feedTiles,
  carousel,
  story,
  thread,
  max,
  accountConnected,
  zernioId,
  group = false,
}: {
  platformName: string
  title: string
  /** The platform has a title field of its own (YouTube) — CON-160. */
  publishesTitle: boolean
  /** The post is a thread, and the editor handed over its plan. */
  sequence: boolean
  /** The plan's posts are drawn above — not waiting, failed or empty. */
  drawn: boolean
  markdown: string
  /** The flattened copy, as the network would receive it. */
  text: string
  /** Attached images that have a URL to render. */
  imageCount: number
  /** Attached videos with a poster to render. */
  videoCount: number
  /** Attached PDFs, which are documents rather than feed pictures. */
  pdfCount: number
  /** Images with no presigned URL — object storage is unconfigured. */
  missingImages: number
  /** Videos with no poster frame — the probe never produced one. */
  missingPosters: number
  /** The platform's ceiling on images in one post, if it has one. */
  imageCap: number | null
  /** Images the feed shows before a "+N" tile — grid networks only. */
  feedTiles?: number
  /** The card is drawn as a swipeable carousel rather than a grid. */
  carousel: boolean
  /** A fullscreen story: no caption, exactly one image. */
  story: boolean
  /** A thread: several posts, each with its own character limit. */
  thread: boolean
  /** The platform's ceiling; `null` while unresolved or where there is none. */
  max: number | null
  accountConnected: boolean
  /** The network, for the lines only one of them needs. */
  zernioId?: string
  /** A Telegram group, where the bot is the sender. */
  group?: boolean
}) {
  const { t } = useTranslation()
  const notes: ReactNode[] = []
  const platform = platformName

  // The whole of a story's copy is dropped, which outranks every other note
  // here — it is the only case where the text the user wrote does not publish
  // in any form.
  if (story && text.trim()) {
    notes.push(
      <span className="text-destructive">
        {t('posts.preview.notes.storyCaption')}
      </span>,
    )
  }

  if (story) {
    if (imageCount === 0) {
      notes.push(
        <span className="text-destructive">
          {t('posts.preview.notes.storyNoImage')}
        </span>,
      )
    } else if (imageCount > 1) {
      notes.push(
        <span className="text-destructive">
          {t('posts.preview.notes.storyManyImages', {
            ...counted(imageCount),
            platform,
          })}
        </span>,
      )
    }
  }

  if (title.trim() && !publishesTitle) {
    notes.push(t('posts.preview.notes.titleNotPublished', { platform }))
  }

  // The inverse, and the more surprising one: on YouTube the title *is* the
  // video's name, and leaving it empty does not block the publish — it just
  // names the video something nobody chose.
  if (!title.trim() && publishesTitle) {
    notes.push(t('posts.preview.notes.noTitle', { platform }))
  }

  const telegram = zernioId === TELEGRAM
  if (telegram && group) notes.push(t('telegram.preview.noteSender'))
  if (telegram) notes.push(t('telegram.preview.noteViews'))
  if (zernioId === PINTEREST) notes.push(t('pinterest.preview.noteTitle'))

  // Pointless next to "none of the caption publishes" — and untrue on
  // Telegram, which keeps the formatting.
  if (!story && !telegram && looksLikeMarkdown(markdown)) {
    // The editor stores Markdown and the API flattens it on the way to the
    // network, so the card above is the published text rather than the source.
    // Worth saying once: the user typed bold and it is not going to be bold.
    notes.push(t('posts.preview.notes.formatting', { platform }))
  }

  // Says what the card above is, so only once there is one: under the loading
  // rows, a failure or an empty body there are no posts "below" (CON-585).
  // (The sentence for a thread drawn without its plan — "Ogen does not send
  // the thread yet" — went with the flag that made it reachable, CON-556.)
  if (thread && drawn) {
    notes.push(t('posts.sequence.previewNote'))
  }

  // Past the platform's cap the extra images do not publish at all — a
  // different and worse fact than a feed that collapses them, so it is said
  // first and in the destructive colour. Not on a chain: its images are spread
  // across its posts, and the cap is per post — the thread's own row in the
  // pre-publish bar is what measures them.
  if (!story && !sequence && imageCap !== null && imageCount > imageCap) {
    notes.push(
      <span className="text-destructive">
        {t('posts.preview.notes.imagesCapped', {
          ...counted(imageCount),
          cap: formatNumber(imageCap),
          platform,
        })}
      </span>,
    )
  }

  const publishing =
    imageCap === null ? imageCount : Math.min(imageCount, imageCap)

  if (
    !story &&
    !sequence &&
    feedTiles !== undefined &&
    publishing > feedTiles
  ) {
    notes.push(
      t('posts.preview.notes.feedTiles', {
        ...counted(publishing),
        tiles: formatNumber(feedTiles),
      }),
    )
  }

  if (carousel) {
    notes.push(t('posts.preview.notes.carousel'))
  }

  if (videoCount > 0 && !story) {
    notes.push(
      t('posts.preview.notes.videos', { ...counted(videoCount), platform }),
    )
  }

  if (pdfCount > 0) {
    notes.push(
      t('posts.preview.notes.pdfs', { ...counted(pdfCount), platform }),
    )
  }

  if (missingImages > 0) {
    notes.push(t('posts.preview.notes.missingImages', counted(missingImages)))
  }

  if (missingPosters > 0) {
    notes.push(t('posts.preview.notes.missingPosters', counted(missingPosters)))
  }

  if (!accountConnected) {
    notes.push(t('posts.preview.notes.noAccount', { platform }))
  }

  // `!thread` matters: on a thread the limit is per post, so measuring the
  // whole text against it is wrong in both directions — it fires on threads
  // that are fine, and stays silent about which post is actually too long.
  // Each post's own verdict is drawn under it on the card instead.
  if (
    !thread &&
    max !== null &&
    (telegram ? publishedLength(markdown, zernioId) : charCount(text)) > max
  ) {
    notes.push(
      <span className="text-destructive">
        {t('posts.preview.notes.overLimit', {
          platform,
          limit: formatNumber(max),
        })}
      </span>,
    )
  }

  notes.push(t('posts.preview.notes.approximation', { platform }))

  return (
    <section className="flex flex-col gap-1.5">
      <SmallHeading as="h3">{t('posts.preview.notesHeading')}</SmallHeading>
      <ul className="flex flex-col gap-1.5">
        {notes.map((note, i) => (
          <li key={i} className="text-xs text-secondary-foreground">
            {note}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Skeleton rows drawn while a thread's split is on its way. */
const PENDING_ROWS = { fallback: 3, max: 8 }

/**
 * A thread the preview has no split for yet, in place of the card (CON-556).
 *
 * Pending is the sentence saying what is happening over skeleton rows — an
 * avatar and two lines each, one per post the thread is expected to have —
 * rather than an empty card under "each post below". The expected count is
 * the split the server stored on the last save: pending only happens before
 * the first answer (later edits keep the last one, marked stale), so the
 * stored split is the only count there is. With none, three; never more than
 * eight, which is already a long column of grey. The other three states have
 * no card to draw at all, so each says why: the request failed (with a
 * retry), there is nothing written, or no platform to split it for.
 */
function ThreadWaiting({
  state,
  expected,
  onRetry,
}: {
  state: 'pending' | 'error' | 'empty' | 'noPlatform'
  /** How many posts the post's stored split has; 0 for none. */
  expected: number
  onRetry?: () => void
}) {
  const { t } = useTranslation()

  if (state === 'pending') {
    const rows = Math.min(
      expected > 0 ? expected : PENDING_ROWS.fallback,
      PENDING_ROWS.max,
    )
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        <p className="text-sm text-secondary-foreground">
          {t('posts.sequence.splitPending')}
        </p>
        <div
          className="flex flex-col gap-4 rounded-sm border border-border bg-primary p-3"
          data-testid="thread-pending-rows"
          aria-hidden
        >
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex gap-2">
              <Skeleton className="size-9 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2 pt-1">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <p className="text-sm text-warning">
        {t('posts.sequence.splitFailed')}{' '}
        {onRetry && (
          <TextButton onClick={onRetry}>{t('posts.sequence.retry')}</TextButton>
        )}
      </p>
    )
  }

  return (
    <Placeholder>
      {t(
        state === 'empty'
          ? 'posts.sequence.splitEmpty'
          : 'posts.sequence.splitNoPlatform',
      )}
    </Placeholder>
  )
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm text-tertiary-foreground">{children}</p>
}

/**
 * Where the card goes once there is one to draw: its shape, dashed and on no
 * surface — the look of a thing not there yet (CON-556's frame C).
 */
function Placeholder({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-border p-6 text-sm text-tertiary-foreground">
      {children}
    </p>
  )
}

/** Formatting that will not survive publishing — worth saying so once. */
function looksLikeMarkdown(markdown: string): boolean {
  return /(\*\*|__|~~|^\s*#{1,6}\s|\[[^\]]*\]\([^)]*\))/m.test(markdown)
}
