import { useTranslation } from 'react-i18next'
import { formatNumber } from '@/lib/intl'

/**
 * The line under a thread's post that the gate refuses as too long.
 *
 * An annotation rather than network chrome — X and Threads simply refuse the
 * post past the limit, so there is nothing authentic to reproduce, and "which
 * post in the thread is too long" is unanswerable from the notes alone once a
 * thread runs past a few posts. Drawn only on the gate's word (`over`), never
 * on a count made here (CON-556).
 */
export function OverLimitLine({
  count,
  limit,
  color,
}: {
  count: number
  /** The per-post ceiling; `null` when the card does not know it. */
  limit: number | null
  /** The network's own danger colour, from `previewTheme`. */
  color: string
}) {
  const { t } = useTranslation()
  return (
    <div className="pt-1 font-semibold" style={{ color, fontSize: 12 }}>
      {limit !== null
        ? t('posts.preview.overLimit', {
            length: formatNumber(count),
            limit: formatNumber(limit),
          })
        : t('posts.preview.overLimitNoLimit')}
    </div>
  )
}
