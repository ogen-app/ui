import { useEffect, useRef, useSyncExternalStore } from 'react'
import { ArrowSquareOutIcon, QuestionIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { useHelpArticle, useHelpRelease } from '@/hooks/useHelp'
import { useLocale } from '@/hooks/useLocale'
import { useMarkReleaseSeen } from '@/hooks/useWhatsNew'
import { cn } from '@/lib'
import { awaiting } from '@/lib/fetched'
import { formatDate } from '@/lib/intl'
import { useHelpStore } from '@/stores/helpStore'
import { useSettingsStore } from '@/stores/settingsStore'
import type {
  HelpReleaseAvailability,
  HelpReleaseHighlight,
  HelpReleaseMedia,
} from '@/types/help'
import { HelpArticleBody } from '@/components/help/HelpArticleBody'
import { HelpEmptyState } from '@/components/help/HelpEmptyState'
import { Spinner } from '@/components/ui/spinner'
import { TextButton } from '@/components/ui/text-button'

/**
 * A release in the help panel (CON-652), opened from What's new in the Help
 * menu: its date, title, cover and summary, then each highlight with its
 * picture and the help articles that describe it, which open in this same
 * panel with Back returning here. The full list of fixes stays on
 * getogen.com, which the foot links to.
 *
 * Opening it is what clears the unread dot on Help, so a link to it
 * (`#help/whats-new/ogen-8`) clears it too.
 */

/**
 * The release's page on the site. English only: the site has no changelog in
 * another language yet, and an English page beats a missing one.
 */
const changelogUrl = (number: number) =>
  `https://getogen.com/en/changelog/ogen-${number}`

/** The rail is at most ~400px wide; twice that keeps a picture sharp. */
const IMAGE_WIDTH = 800

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const reducedMotionQuery = () =>
  typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION)
    : null

/** Whether the reader has asked for less motion, kept up to date. */
function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = reducedMotionQuery()
      query?.addEventListener('change', onChange)
      return () => query?.removeEventListener('change', onChange)
    },
    () => reducedMotionQuery()?.matches ?? false,
    () => false,
  )
}

export function HelpRelease({
  number,
  showing,
}: {
  number: number
  showing: boolean
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const query = useHelpRelease(showing ? number : null)
  const release = query.data
  const markSeen = useMarkReleaseSeen()

  useEffect(() => {
    if (showing && release) void markSeen(release.number)
  }, [showing, release, markSeen])

  if (awaiting(query)) {
    return (
      <div className="flex justify-center py-8">
        <Spinner tone="onSurface" />
      </div>
    )
  }
  if (query.isError) {
    return (
      <HelpEmptyState
        title={t('help.empty.failed.title')}
        body={t('help.empty.failed.body')}
        action={t('help.empty.failed.retry')}
        onAction={() => void query.refetch()}
      />
    )
  }
  if (!release) {
    return (
      <HelpEmptyState
        title={t('help.release.notFound.title')}
        body={t('help.release.notFound.body')}
        action={t('help.empty.askOgen')}
        onAction={() => useSettingsStore.getState().openRightPanel('assistant')}
      />
    )
  }

  return (
    <>
      <p className="text-tertiary-foreground text-xs">
        {formatDate(
          release.date,
          // A calendar day, not an instant: read in UTC, or it is the day
          // before anywhere west of Greenwich.
          { dateStyle: 'long', timeZone: 'UTC' },
          locale,
        )}
      </p>
      <h3 className="text-foreground text-base font-semibold">
        {release.title}
      </h3>
      {release.cover && <ReleaseMedia media={release.cover} />}
      {/* The release in a sentence, set apart the way an article's summary
          is: a reader who wanted only the gist stops here. */}
      <p className="bg-tertiary text-foreground rounded-md p-3 text-sm">
        {release.summary}
      </p>
      {release.language !== locale && (
        <p className="text-tertiary-foreground text-xs">
          {t('help.release.untranslated')}
        </p>
      )}
      {release.highlights.map((highlight) => (
        <Highlight key={highlight._key} highlight={highlight} />
      ))}
      <div className="border-border mt-6 border-t pt-4">
        <a
          href={changelogUrl(release.number)}
          target="_blank"
          rel="noreferrer noopener"
          className="text-foreground inline-flex items-center gap-1 text-sm underline underline-offset-2 hover:text-accent"
        >
          {t('help.release.readOnSite')}
          <ArrowSquareOutIcon
            className="size-3.5"
            aria-label={t('common.opensInNewTab')}
          />
        </a>
      </div>
    </>
  )
}

/** One change: its title, who has it yet, its picture, its words, its help. */
function Highlight({ highlight }: { highlight: HelpReleaseHighlight }) {
  return (
    <section className="border-border mt-6 flex flex-col gap-3 border-t pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{highlight.title}</h2>
        <AvailabilityTag availability={highlight.availability} />
      </div>
      {highlight.media && <ReleaseMedia media={highlight.media} />}
      <HelpArticleBody body={highlight.body} />
      {highlight.articles.length > 0 && (
        <ul className="flex flex-col items-start gap-1">
          {highlight.articles.map((key) => (
            <li key={key}>
              <OpenHelp articleKey={key} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Only what says something: a change everyone has needs no tag. */
function AvailabilityTag({
  availability,
}: {
  availability: HelpReleaseAvailability | null
}) {
  const { t } = useTranslation()
  const label =
    availability === 'rolling-out'
      ? t('help.release.availability.rollingOut')
      : availability === 'beta'
        ? t('help.release.availability.beta')
        : null
  if (!label) return null
  return (
    <span className="bg-tertiary text-secondary-foreground shrink-0 rounded-sm px-1.5 text-xs font-medium">
      {label}
    </span>
  )
}

/**
 * A help article that describes the change, opened in this panel — Back
 * comes back to the release. Named by its title once it has arrived, since a
 * highlight can list more than one.
 */
function OpenHelp({ articleKey }: { articleKey: string }) {
  const { t } = useTranslation()
  const push = useHelpStore((s) => s.push)
  const { data: article } = useHelpArticle(articleKey)
  return (
    <TextButton
      tone="quiet"
      className="-ml-1 flex items-center gap-1 px-1 py-0.5 text-sm"
      onClick={() => push(articleKey)}
    >
      <QuestionIcon className="size-4 shrink-0" />
      {article
        ? t('help.release.openHelpOn', { title: article.title })
        : t('help.release.openHelp')}
    </TextButton>
  )
}

/**
 * A release's picture, or its short muted loop. A loop plays by itself
 * unless the reader has asked for less motion; then it waits, with controls
 * — and asking for less while it plays stops it.
 */
function ReleaseMedia({ media }: { media: HelpReleaseMedia }) {
  const frame = 'border-border w-full rounded-md border'
  if (media.video)
    return (
      <ReleaseVideo video={media.video} alt={media.alt} className={frame} />
    )
  if (!media.image) return null
  return (
    <img
      src={`${media.image.url}?w=${IMAGE_WIDTH}&auto=format`}
      alt={media.alt}
      width={media.image.width}
      height={media.image.height}
      loading="lazy"
      className={cn(frame, 'h-auto')}
    />
  )
}

function ReleaseVideo({
  video,
  alt,
  className,
}: {
  video: NonNullable<HelpReleaseMedia['video']>
  alt: string
  className: string
}) {
  const still = useReducedMotion()
  const ref = useRef<HTMLVideoElement>(null)
  // `autoPlay` only decides the start; a change of mind mid-loop has to be
  // acted on.
  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (still) element.pause()
    else void element.play()?.catch(() => {})
  }, [still])
  return (
    <video
      ref={ref}
      src={video.url}
      poster={video.poster?.url}
      aria-label={alt}
      className={className}
      muted
      loop
      playsInline
      autoPlay={!still}
      controls={still}
    />
  )
}
