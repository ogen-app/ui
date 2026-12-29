import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { PieceMember } from '@/types/posts'
import { PlatformMark } from './marks'
import { formatPieceTime } from './pieceCopy'

/**
 * Where an adaptation would land if the open move question is answered yes
 * (CON-638): a dashed line at its own time, the size of a slim line on the
 * week and of a month line on the month. The only outline a message ever
 * draws, and not a membership one — it goes with the question. Decorative:
 * the bar's own sentence says what would happen, so it is hidden from
 * assistive tech and from the pointer.
 */
export function LandingPreview({
  member,
  at,
  view,
}: {
  member: PieceMember
  at: Date
  view: 'week' | 'month'
}) {
  const { t, i18n } = useTranslation()
  const platform = usePlatformCatalog().resolve(member.platform_id)
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none flex w-full shrink-0 items-center gap-1 border border-dashed border-quaternary-foreground px-2 text-xs text-tertiary-foreground',
        view === 'week' ? 'h-7' : 'h-6',
      )}
    >
      <span className="shrink-0 tabular-nums">
        {formatPieceTime(at.toISOString(), i18n.language)}
      </span>
      <PlatformMark platformId={member.platform_id} />
      <span
        className={cn(
          'font-medium text-secondary-foreground',
          view === 'week' ? 'shrink-0' : 'min-w-0 truncate',
        )}
      >
        {platform?.name ?? t('posts.noPlatform')}
      </span>
      {view === 'week' && (
        <span className="min-w-0 flex-1 truncate">
          {t('calendar.move.wouldLand')}
        </span>
      )}
    </div>
  )
}
