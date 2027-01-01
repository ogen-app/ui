import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import type { LineRun } from '@/types/assistant'

/**
 * The lines an edit rewrote (CON-495, board 7): each run on its own hairline,
 * the old lines struck through above the new ones. A run that only adds has
 * no struck half, one that only removes no new one; a blank line keeps its
 * height, so a removed paragraph break still reads as one.
 *
 * The assistant's results draw it, and so does the post screen's "Show what
 * changed" for an adaptation behind its original (CON-639), from the same
 * server diff.
 *
 * `banded` (the carry-over offer, 8.1-C): each old line on a pale red band,
 * struck through in red, and each new one on a pale green band. The words
 * stay the foreground colour, so both pass contrast in either theme — green
 * or red ink on its own pale band doesn't.
 */
export function LineDiff({
  runs,
  banded = false,
}: {
  runs: LineRun[]
  banded?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div
      className="flex flex-col"
      aria-label={t('assistant.repair.lines.label')}
    >
      {runs.map((run, i) => (
        <div
          key={i}
          className="flex flex-col gap-1 border-t border-border py-2.5 text-sm/[1.5]"
        >
          {run.before.map((line, j) => (
            <del
              key={`b${j}`}
              className={cn(
                'min-h-[1.5em] whitespace-pre-wrap break-words',
                banded
                  ? 'bg-negative/10 px-3 py-1 text-foreground decoration-negative'
                  : 'text-secondary-foreground',
              )}
            >
              <span className="sr-only">
                {t('assistant.repair.lines.removed')}
              </span>
              {line}
            </del>
          ))}
          {run.after.map((line, j) => (
            <ins
              key={`a${j}`}
              className={cn(
                'min-h-[1.5em] whitespace-pre-wrap break-words text-foreground no-underline',
                banded && 'bg-positive/10 px-3 py-1',
              )}
            >
              <span className="sr-only">
                {t('assistant.repair.lines.added')}
              </span>
              {line}
            </ins>
          ))}
        </div>
      ))}
    </div>
  )
}
