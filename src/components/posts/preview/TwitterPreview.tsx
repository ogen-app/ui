import {
  BookmarkSimpleIcon,
  ChartBarIcon,
  ChatCircleIcon,
  DotsThreeIcon,
  HeartIcon,
  RepeatIcon,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { PLATFORM_FOLDS } from '@/lib/socialText.ts'
import {
  FoldedText,
  PreviewAvatar,
  PreviewMedia,
  PreviewSurface,
} from './previewParts.tsx'
import { TWITTER as C } from './previewTheme.ts'
import { PostProblems } from './PostProblems.tsx'
import { SequenceRow } from './SequenceRow.tsx'
import type {
  PreviewAuthor,
  PreviewProps,
  PreviewSequenceItem,
} from './types.ts'

/**
 * An X (Twitter) post, or a thread of them.
 *
 * The limit is the whole story here: 280 characters is both the fold and the
 * cap, so there is no "see more" to preview — text either fits or the post is
 * rejected. What the card is for instead is the shape of that constraint,
 * which is much harder to feel in an editor sized for LinkedIn: four images
 * maximum, and a caption that a single URL can eat a tenth of.
 *
 * A thread is the exception: the 280 characters apply *per post*, so a
 * 900-character thread is perfectly valid. The editor hands its posts over
 * (`sequence`), each with the media it carries and the gate's verdict on its
 * length — the server's own split, asked for through
 * `POST /api/posts/thread/preview`, so the card draws what will publish.
 *
 * The avatar sits in its own column with everything else indented past it,
 * which is X's layout and the reason its text measure is narrower than the
 * other networks' at the same card width.
 */
export function TwitterPreview({
  text,
  media,
  author,
  timeLabel,
  postType,
  sequence,
  current = null,
  onSelectPost,
  feed = null,
}: PreviewProps) {
  const { t } = useTranslation()
  const thread = postType === 'thread' && !!sequence
  const all: PreviewSequenceItem[] = sequence ?? [{ text, media, problems: [] }]
  // In the feed a thread is its first post and a way into the rest.
  const posts = feed ? all.slice(0, 1) : all

  return (
    <PreviewSurface style={{ borderRadius: 16 }}>
      {posts.map((post, i) => {
        const tweet = (
          <Tweet
            post={post}
            author={author}
            timeLabel={timeLabel}
            // In the feed the first post folds like any other post does; what
            // is wrong with it is still said.
            whole={thread && !feed}
            problems={thread ? post.problems : []}
            connector={i < posts.length - 1}
          />
        )
        return thread && !feed ? (
          <SequenceRow
            key={i}
            index={i}
            total={posts.length}
            current={current === i}
            onSelect={onSelectPost}
          >
            {tweet}
          </SequenceRow>
        ) : (
          <div key={i}>{tweet}</div>
        )
      })}
      {/* X's own link under a thread's first post in a timeline. */}
      {feed && feed.replies > 0 && (
        <div
          className="px-3 pb-3 pl-[60px]"
          style={{ color: C.link, fontSize: 15 }}
        >
          {t('posts.sequence.preview.showThread')}
        </div>
      )}
    </PreviewSurface>
  )
}

function Tweet({
  post,
  author,
  timeLabel,
  whole,
  problems,
  connector,
}: {
  /** The post's text, media and what is wrong with it. */
  post: PreviewSequenceItem
  author: PreviewAuthor
  timeLabel: string
  /** A thread's post, shown whole: no fold, which would hide what is over. */
  whole: boolean
  /** What is wrong with it, called out under it. */
  problems: string[]
  /** Draw the line down to the next post. */
  connector: boolean
}) {
  const { t } = useTranslation()
  const { text, media } = post
  const name = author.name ?? t('posts.preview.placeholderName')
  const handle = author.username ? `@${author.username}` : null

  return (
    <div
      className="flex gap-2 p-3"
      style={{ paddingBottom: connector ? 0 : 12 }}
    >
      <div className="flex shrink-0 flex-col items-center">
        <PreviewAvatar
          src={author.avatarUrl}
          name={name}
          size={40}
          background={C.link}
        />
        {/* X's thread line: what makes several cards read as one post rather
            than as three unrelated ones in a feed. */}
        {connector && (
          <div
            className="mt-1 min-h-2 w-0.5 flex-1"
            style={{ background: C.border }}
          />
        )}
      </div>

      <div className={`min-w-0 flex-1 ${connector ? 'pb-3' : ''}`}>
        <div className="flex items-center gap-1" style={{ fontSize: 15 }}>
          <span className="truncate font-bold" style={{ color: C.text }}>
            {name}
          </span>
          {/* The handle is what identifies the account on X — but it is
              also the first thing to lose when the name is long, which is
              why it truncates and the name does not. */}
          {handle && (
            <span className="min-w-0 truncate" style={{ color: C.muted }}>
              {handle}
            </span>
          )}
          <span aria-hidden style={{ color: C.muted }}>
            ·
          </span>
          <span className="shrink-0" style={{ color: C.muted }}>
            {timeLabel}
          </span>
          <DotsThreeIcon
            className="ml-auto size-5 shrink-0"
            style={{ color: C.muted }}
            aria-hidden
          />
        </div>

        <div className="pt-0.5">
          {whole ? (
            // No fold: within a thread the whole segment is the post, and
            // hiding its tail behind "Show more" would hide exactly the part
            // that puts it over the limit.
            <div
              className="whitespace-pre-wrap break-words"
              style={{ color: C.text, fontSize: 15, lineHeight: 1.3125 }}
            >
              {text}
            </div>
          ) : (
            <FoldedText
              text={text}
              fold={PLATFORM_FOLDS.twitter}
              moreLabel={t('posts.preview.showMore')}
              color={C.text}
              moreColor={C.link}
              style={{ fontSize: 15, lineHeight: 1.3125 }}
            />
          )}
        </div>

        {/* An annotation rather than X chrome — X simply refuses to post at
            281 characters, so there is nothing authentic to reproduce, and
            "which post in the thread is too long" is unanswerable from the
            notes alone once a thread runs past a few segments. */}
        <PostProblems problems={problems} color={C.danger} />

        {media.length > 0 && (
          // X rounds and outlines the media block rather than letting it
          // bleed to the card edge, so it is wrapped rather than handed a
          // radius — `PreviewMedia` owns its own layout inside.
          <div
            className="mt-3"
            style={{
              borderRadius: 16,
              overflow: 'hidden',
              border: `1px solid ${C.border}`,
            }}
          >
            <PreviewMedia items={media} background={C.surface} />
          </div>
        )}

        {/* Spread the full width, unlabelled: X shows counts, and a count
            we do not have is worse than none. */}
        <div
          className="flex items-center justify-between pt-3"
          style={{ color: C.action, maxWidth: 320 }}
        >
          <ChatCircleIcon className="size-[18px]" aria-hidden />
          <RepeatIcon className="size-[18px]" aria-hidden />
          <HeartIcon className="size-[18px]" aria-hidden />
          <ChartBarIcon className="size-[18px]" aria-hidden />
          <BookmarkSimpleIcon className="size-[18px]" aria-hidden />
        </div>
      </div>
    </div>
  )
}
