import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { counted } from '@/lib/intl'
import type { PieceMember } from '@/types/posts'
import { PlatformMark } from './marks'

/** How many marks are drawn before the rest become "+N". */
const MAX_MARKS = 5

/**
 * The platforms a message goes out on (CON-637): each member's mark in member
 * order, overlapping, at most five and then "+N". Each sits in a small disc of
 * the surface it is drawn on (`surface`), so the overlap reads as a cut rather
 * than as two logos run together.
 *
 * A screen reader hears the count of distinct platforms instead.
 */
export function PlatformStack({
  members,
  surface = 'bg-primary',
  className,
}: {
  members: readonly Pick<PieceMember, 'post_id' | 'platform_id'>[]
  /** The fill behind the stack, which each disc repeats. */
  surface?: string
  className?: string
}) {
  const { t } = useTranslation()
  const shown = members.slice(0, MAX_MARKS)
  const more = members.length - shown.length
  const platforms = new Set(members.map((m) => m.platform_id)).size
  return (
    <span className={cn('flex shrink-0 items-center', className)}>
      <span aria-hidden className="flex items-center">
        {shown.map((member, i) => (
          <span
            key={member.post_id}
            className={cn(
              'flex size-3.5 items-center justify-center rounded-full',
              surface,
              i > 0 && '-ml-1',
            )}
          >
            <PlatformMark platformId={member.platform_id} />
          </span>
        ))}
        {more > 0 && (
          <span className="ml-0.5 text-xs tabular-nums text-tertiary-foreground">
            {t('calendar.adaptations.moreStack', counted(more))}
          </span>
        )}
      </span>
      <span className="sr-only">
        {t('calendar.adaptations.platforms', counted(platforms))}
      </span>
    </span>
  )
}
