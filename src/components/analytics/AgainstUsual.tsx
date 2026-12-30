import { useTranslation } from 'react-i18next'
import {
  ArrowDownRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
} from '@phosphor-icons/react'
import { cn } from '@/lib'
import { formatNumber } from '@/lib/intl'
import type { AgainstDirection } from '@/types/analytics'
import { signedPercent } from './messageCopy'

const ARROW = {
  above: ArrowUpRightIcon,
  below: ArrowDownRightIcon,
  typical: ArrowRightIcon,
} as const

/**
 * A post's rate against its platform's usual (CON-641): "+92%" with its
 * arrow, green above, red below and grey about usual — by the server's
 * `direction`, never a threshold here — and the word a screen reader hears,
 * so the sign is never colour alone. With no multiple it is a quiet mark
 * titled by why (`reason`), or a dash when there is none.
 */
export function AgainstUsual({
  multiple,
  direction,
  reason,
  empty = '—',
  className,
}: {
  multiple: number | null
  direction: AgainstDirection | null
  reason?: string
  /** What stands in for a missing multiple: a dash, or the grid's dot. */
  empty?: string
  className?: string
}) {
  const { t, i18n } = useTranslation()
  if (multiple === null || !direction)
    return (
      <span
        title={reason}
        className={cn('text-tertiary-foreground', className)}
      >
        <span aria-hidden>{empty}</span>
        {reason && <span className="sr-only">{reason}</span>}
      </span>
    )
  const Arrow = ARROW[direction]
  return (
    <span
      title={t('analytics.tile.vsTypicalMultiple', {
        value: formatNumber(
          multiple,
          { maximumFractionDigits: 1 },
          i18n.language,
        ),
      })}
      className={cn(
        'inline-flex items-center gap-1 tabular-nums',
        direction === 'above'
          ? 'text-positive'
          : direction === 'below'
            ? 'text-negative'
            : 'text-secondary-foreground',
        className,
      )}
    >
      <Arrow aria-hidden weight="bold" className="size-3 shrink-0" />
      {signedPercent(multiple, i18n.language)}
      <span className="sr-only">
        {t(`analytics.across.usual.${direction}`)}
      </span>
    </span>
  )
}
