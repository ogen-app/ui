import {
  ChatCircleIcon,
  DotsThreeIcon,
  HeartIcon,
  PaperPlaneTiltIcon,
  RepeatIcon,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { PLATFORM_FOLDS } from '@/lib/socialText.ts'
import {
  CarouselDots,
  FoldedText,
  PreviewAvatar,
  PreviewCarousel,
  PreviewMedia,
  PreviewSurface,
  useCarousel,
  useNaturalAspect,
} from './previewParts.tsx'
import { FEED_RANGES, fitAspect } from './frames.ts'
import { THREADS as C } from './previewTheme.ts'
import { PostProblems } from './PostProblems.tsx'
import { SequenceRow } from './SequenceRow.tsx'
import { counted } from '@/lib/intl'
import type {
  PreviewAuthor,
  PreviewMediaItem,
  PreviewProps,
  PreviewSequenceItem,
} from './types.ts'

/**
 * A Threads post, or a thread of them.
 *
 * Threads reads like X and behaves like Instagram: a 500-character cap that
 * is also the fold, and multi-image posts that swipe rather than tile. It
 * inherits the Instagram account, so the handle in the header is the same one
 * the Instagram card shows — worth seeing side by side, because that is the
 * account the post actually goes out as.
 *
 * A thread is drawn as the chain it is (CON-284): one card per post, each
 * with the media that post carries and the gate's verdict on its length.
 */
export function ThreadsPreview({
  text,
  media,
  author,
  timeLabel,
  sequence,
  current = null,
  onSelectPost,
  feed = null,
}: PreviewProps) {
  const { t } = useTranslation()
  const handle =
    author.username ?? author.name ?? t('posts.preview.placeholderHandle')
  const all: PreviewSequenceItem[] = sequence ?? [{ text, media, problems: [] }]
  // In the feed a thread is its first post and its replies' count.
  const posts = feed ? all.slice(0, 1) : all
  const chain = !!sequence && !feed

  return (
    <PreviewSurface style={{ borderRadius: 8 }}>
      {posts.map((post, i) => {
        const card = (
          <ThreadsPost
            text={post.text}
            media={post.media}
            problems={sequence ? post.problems : []}
            handle={handle}
            author={author}
            timeLabel={timeLabel}
            // Within a chain the whole post is shown: hiding its tail behind
            // "more" would hide exactly the part that puts it over the limit.
            // In the feed the first post folds like any other post does.
            folded={!chain}
            connector={i < posts.length - 1}
          />
        )
        return chain ? (
          <SequenceRow
            key={i}
            index={i}
            total={posts.length}
            current={current === i}
            onSelect={onSelectPost}
          >
            {card}
          </SequenceRow>
        ) : (
          <div key={i}>{card}</div>
        )
      })}
      {/* Threads shows a first post's replies as a count under it. */}
      {feed && feed.replies > 0 && (
        <div
          className="px-3 pb-3 pl-[56px]"
          style={{ color: C.muted, fontSize: 15 }}
        >
          {t('posts.sequence.preview.replies', counted(feed.replies))}
        </div>
      )}
    </PreviewSurface>
  )
}

function ThreadsPost({
  text,
  media,
  problems,
  handle,
  author,
  timeLabel,
  folded,
  connector,
}: {
  text: string
  media: PreviewMediaItem[]
  /** What is wrong with it — only ever drawn on a thread's post. */
  problems: string[]
  handle: string
  author: PreviewAuthor
  timeLabel: string
  /** Draw the "more" fold, as a single post does. */
  folded: boolean
  /** Draw the line down to the next post of the chain. */
  connector: boolean
}) {
  const carousel = useCarousel(media.length)
  const lead = useNaturalAspect(media.length > 1 ? media[0].url : undefined)
  const { t } = useTranslation()

  return (
    <div
      className="flex gap-2 p-3"
      style={{ paddingBottom: connector ? 0 : 12 }}
    >
      <div className="flex shrink-0 flex-col items-center">
        <PreviewAvatar
          src={author.avatarUrl}
          name={handle}
          size={36}
          background={C.muted}
        />
        {/* Threads' own thread line: what makes several cards read as one post
            rather than as unrelated ones in a feed. */}
        {connector && (
          <div
            className="mt-1 min-h-2 w-0.5 flex-1"
            style={{ background: C.dotMuted }}
          />
        )}
      </div>

      <div className={`min-w-0 flex-1 ${connector ? 'pb-3' : ''}`}>
        <div className="flex items-center gap-1.5" style={{ fontSize: 15 }}>
          <span
            className="min-w-0 truncate font-semibold"
            style={{ color: C.text }}
          >
            {handle}
          </span>
          <span
            className="ml-auto shrink-0"
            style={{ color: C.muted, fontSize: 14 }}
          >
            {timeLabel}
          </span>
          <DotsThreeIcon
            className="size-5 shrink-0"
            style={{ color: C.muted }}
            aria-hidden
          />
        </div>

        <div className="pt-0.5">
          {folded ? (
            <FoldedText
              text={text}
              fold={PLATFORM_FOLDS.threads}
              moreLabel={t('posts.preview.more')}
              color={C.text}
              moreColor={C.muted}
              style={{ fontSize: 15, lineHeight: 1.3333 }}
            />
          ) : (
            <div
              className="whitespace-pre-wrap break-words"
              style={{ color: C.text, fontSize: 15, lineHeight: 1.3333 }}
            >
              {text}
            </div>
          )}
        </div>

        <PostProblems problems={problems} color={C.danger} />

        {media.length > 0 && (
          <div className="mt-2" style={{ borderRadius: 8, overflow: 'hidden' }}>
            {media.length === 1 ? (
              <PreviewMedia
                items={media}
                range={FEED_RANGES.threads}
                background={C.surface}
              />
            ) : (
              <PreviewCarousel
                carousel={carousel}
                items={media}
                // Threads shows the strip at the first image's shape and
                // scrolls sideways, so every slide takes that shape here.
                aspect={fitAspect(lead, FEED_RANGES.threads) ?? 1}
                background={C.surface}
                arrowColor={C.text}
              />
            )}
          </div>
        )}

        <div className="flex items-center gap-4 pt-3" style={{ color: C.text }}>
          <HeartIcon className="size-5" aria-hidden />
          <ChatCircleIcon className="size-5" aria-hidden />
          <RepeatIcon className="size-5" aria-hidden />
          <PaperPlaneTiltIcon className="size-5" aria-hidden />
        </div>

        {/* Below the actions rather than over the image: Threads' own dots
            sit under the strip, and an overlay would fight the photo. The
            wrapper is conditional too — `CarouselDots` renders nothing for a
            single image, but its padding would still push the card. */}
        {media.length > 1 && (
          <div className="pt-2">
            <CarouselDots
              carousel={carousel}
              activeColor={C.dot}
              mutedColor={C.dotMuted}
            />
          </div>
        )}
      </div>
    </div>
  )
}
