import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { formatNumber } from '@/lib/intl'
import type { AgainstDirection } from '@/types/analytics'
import { signOf, signedPercent } from './messageCopy'

/**
 * A post's rate against its platform's usual (CON-641): "+92%", green for a
 * rise and red for a fall, and the word a screen reader hears, so the sign is
 * never colour alone. With no multiple it is a quiet mark titled by why
 * (`reason`), or a dash when there is none.
 */
export function AgainstUsual({
  multiple,
  direction,
  reason,
  empty = '—',
  tone = 'ink',
  className,
}: {
  multiple: number | null
  direction: AgainstDirection | null
  reason?: string
  /** What stands in for a missing multiple: a dash, or the grid's dot. */
  empty?: string
  /** `ink`: the figure in its sign's colour; `plain`: on a tinted tile. */
  tone?: 'ink' | 'plain'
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
  const sign = signOf(multiple)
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
        'tabular-nums',
        tone === 'plain'
          ? 'text-foreground'
          : sign === 'rise'
            ? 'text-positive'
            : sign === 'fall'
              ? 'text-negative'
              : 'text-secondary-foreground',
        className,
      )}
    >
      {signedPercent(multiple, i18n.language)}
      <span className="sr-only">
        {t(`analytics.across.usual.${direction}`)}
      </span>
    </span>
  )
}

/**
 * The bar under "Against its usual" (7.1-A): it grows from a centre line,
 * green to the right for a rise and red to the left for a fall, as far as the
 * multiple's swing over `maxSwing` — the largest in the table. Decorative:
 * the figure above it says the same in words.
 */
export function SwingBar({
  multiple,
  maxSwing,
  className,
}: {
  multiple: number
  /** The largest |multiple − 1| in the table; the bar's half-width. */
  maxSwing: number
  className?: string
}) {
  const swing = multiple - 1
  const half = maxSwing > 0 ? Math.min(1, Math.abs(swing) / maxSwing) * 50 : 0
  const sign = signOf(multiple)
  return (
    <div
      aria-hidden
      className={cn('relative h-1.5 w-full bg-quaternary', className)}
    >
      <span className="absolute inset-y-[-2px] left-1/2 w-px bg-tertiary-foreground" />
      {sign !== 'flat' && (
        <span
          className={cn(
            'absolute inset-y-0',
            sign === 'rise' ? 'left-1/2 bg-positive' : 'right-1/2 bg-negative',
          )}
          style={{ width: `${Math.max(1, half)}%` }}
        />
      )}
    </div>
  )
}
