import { useTranslation } from 'react-i18next'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { cn } from '@/lib'
import type { PlatformOption } from './types'

/**
 * A connected platform with no numbers, in a scope bar (CON-592): its mark
 * greyed, a "no stats" caption, and the reason on hover. Not a toggle — there
 * is nothing of it in the figures to switch off.
 */
export function NoStatsMark({
  platform,
  className,
}: {
  platform: PlatformOption
  className?: string
}) {
  const { t } = useTranslation()
  const info = usePlatformCatalog().resolve(platform.id)
  const Icon = info?.icon
  const title = t('telegram.analytics.filterNoStatsTitle', {
    platform: platform.label,
  })
  return (
    <span
      title={title}
      className={cn(
        'flex items-center gap-1.5 rounded-md border border-dashed border-quinary px-2 text-tertiary-foreground',
        className,
      )}
    >
      <span aria-hidden className="flex opacity-60">
        {Icon ? (
          <Icon className="size-4" weight="fill" />
        ) : (
          platform.label.slice(0, 2)
        )}
      </span>
      <span className="text-xs">{t('telegram.analytics.filterNoStats')}</span>
      <span className="sr-only">{title}</span>
    </span>
  )
}
