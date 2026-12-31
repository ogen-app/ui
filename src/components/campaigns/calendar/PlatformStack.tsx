import { useTranslation } from 'react-i18next'
import { CircleDashedIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { counted } from '@/lib/intl'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { PieceMember } from '@/types/posts'
import { PlatformMark } from './marks'

/** How many marks are drawn before the rest become "+N". */
const MAX_MARKS = 5

/**
 * The platforms a message goes out on (CON-637): each member's mark in member
 * order, overlapping, at most five and then "+N". Each sits in a disc ringed
 * by the surface it is drawn on (`surface`), so the overlap reads as a cut
 * rather than as two logos run together.
 *
 * Two sizes. `card`, a calendar card's: 14px bare marks, each disc filled with
 * the surface. `row`, a posts list's folded row (CON-673): discs as big as the
 * account avatars in the rows under it, in the platform's colour with its logo
 * knocked out white, the surface as a ring — so `surface` there is ring
 * classes, not a fill.
 *
 * A screen reader hears the count of distinct platforms instead.
 */
export function PlatformStack({
  members,
  size = 'card',
  surface = 'bg-primary',
  className,
}: {
  members: readonly Pick<PieceMember, 'post_id' | 'platform_id'>[]
  size?: 'card' | 'row'
  /** What separates the discs: a fill at `card` size, a ring at `row`. */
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
        {shown.map((member, i) =>
          size === 'row' ? (
            <PlatformDisc
              key={member.post_id}
              platformId={member.platform_id}
              // Overlapping by a third.
              className={cn(surface, i > 0 && '-ml-2')}
            />
          ) : (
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
          ),
        )}
        {more > 0 && (
          <span
            className={cn(
              'text-xs tabular-nums text-tertiary-foreground',
              size === 'row' ? 'ml-1' : 'ml-0.5',
            )}
          >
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

/**
 * One platform at a row's size: the `AccountAvatar` `sm` disc, in the brand's
 * colour with its logo white, as the avatar's own badge draws it — a
 * network's mark is its own, and a semantic token would repaint it.
 */
function PlatformDisc({
  platformId,
  className,
}: {
  platformId: string
  className?: string
}) {
  const info = usePlatformCatalog().resolve(platformId)
  const Icon = info?.icon ?? CircleDashedIcon
  return (
    <span
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full ring-2',
        !info?.color && 'bg-tertiary text-tertiary-foreground',
        className,
      )}
      style={info?.color ? { background: info.color } : undefined}
    >
      <Icon
        weight="fill"
        className="size-3.5"
        style={info?.color ? { color: '#ffffff' } : undefined}
      />
    </span>
  )
}
