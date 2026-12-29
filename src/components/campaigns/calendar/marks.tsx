import { CircleDashedIcon, WarningIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { PostStatus } from '@/types/posts'
import { STATUS_ICON, STATUS_TEXT_COLOR } from './status'

/**
 * A platform's logo in its own colour, as a card's platform row draws it —
 * the dashed circle where the platform is unknown. Decorative: whatever sits
 * beside it names the platform in words.
 */
export function PlatformMark({
  platformId,
  className,
}: {
  platformId: string
  className?: string
}) {
  const info = usePlatformCatalog().resolve(platformId)
  const Icon = info?.icon ?? CircleDashedIcon
  return (
    <Icon
      weight="fill"
      color={info?.color}
      aria-hidden
      className={cn('size-3 shrink-0', className)}
    />
  )
}

/**
 * A post's status as the card's leading glyph: its status mark in the status
 * colour, or a warning in its place on a post that can't publish. Decorative —
 * the status reaches a screen reader as text beside it.
 */
export function PostStatusIcon({
  status,
  problem = false,
  className,
}: {
  status: PostStatus
  problem?: boolean
  className?: string
}) {
  const Icon = problem ? WarningIcon : STATUS_ICON[status]
  return (
    <Icon
      weight="bold"
      aria-hidden
      className={cn('size-3 shrink-0', STATUS_TEXT_COLOR[status], className)}
    />
  )
}

/** The tag that says which post of a message is its original. */
export function OriginalTag({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'shrink-0 bg-tertiary px-1 text-xs leading-4 text-secondary-foreground',
        className,
      )}
    >
      {t('calendar.adaptations.original')}
    </span>
  )
}
