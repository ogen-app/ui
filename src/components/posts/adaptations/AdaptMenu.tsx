import { useTranslation } from 'react-i18next'
import {
  CaretDownIcon,
  CopyIcon,
  PlusIcon,
  StackIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PlatformMark } from '@/components/campaigns/calendar/marks'

/** One account Adapt can make a draft for: one the message has no post on. */
export type AdaptRow = {
  key: string
  /** For its mark. */
  platformId: string
  /** "X", or "LinkedIn · Marta Kovalenko" where the platform has several. */
  label: string
  /** The type it becomes there — "Thread", "Carousel" (`copyType`). */
  detail?: string
  run: () => void
}

/**
 * Adapt (CON-639): where "Duplicate into draft" was, and on the strip. A row
 * per account the message has no post on yet — its mark, its name and the
 * type it becomes there; a pick makes an adaptation and opens it — then, over
 * a rule, the several-platforms dialog and "Duplicate without linking",
 * today's unrelated copy on the post's own platform (5.1-C, CON-674).
 */
export function AdaptMenu({
  rows,
  unlinked,
  onSeveral,
  running,
  variant,
}: {
  rows: AdaptRow[]
  /** Today's duplicate; absent where it isn't offered. */
  unlinked?: () => void
  onSeveral?: () => void
  running: boolean
  /** `bar`: the filled button in the bar's last place; `strip`: "+ Adapt". */
  variant: 'bar' | 'strip'
}) {
  const { t } = useTranslation()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === 'bar' ? (
          <Button
            type="button"
            variant="defaultInverted"
            size="sm"
            className="h-8"
            disabled={running}
            loading={running}
          >
            <StackIcon />
            <span>{t('posts.adaptations.adapt.button')}</span>
            <CaretDownIcon />
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 shrink-0"
            disabled={running}
          >
            <PlusIcon />
            <span>{t('posts.adaptations.strip.adapt')}</span>
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuLabel>
          {t('posts.adaptations.adapt.header')}
        </DropdownMenuLabel>
        {rows.map((row) => (
          <DropdownMenuItem key={row.key} onSelect={row.run}>
            <PlatformMark platformId={row.platformId} className="size-4" />
            <span className="min-w-0 truncate">{row.label}</span>
            {row.detail && (
              <span className="ml-auto pl-4 text-xs text-tertiary-foreground">
                {row.detail}
              </span>
            )}
          </DropdownMenuItem>
        ))}
        {(onSeveral || unlinked) && rows.length > 0 && (
          <DropdownMenuSeparator />
        )}
        {onSeveral && (
          <DropdownMenuItem onSelect={onSeveral}>
            <StackIcon />
            <span>{t('posts.adaptations.adapt.several')}</span>
          </DropdownMenuItem>
        )}
        {unlinked && (
          <DropdownMenuItem onSelect={unlinked}>
            <CopyIcon />
            <span>{t('posts.adaptations.adapt.unlinked')}</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
