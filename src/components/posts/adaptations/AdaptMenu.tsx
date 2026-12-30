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
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** One account Adapt can make a draft for. */
export type AdaptRow = {
  key: string
  /** "X", or "LinkedIn · Marta Kovalenko" where the platform has several. */
  label: string
  /** What it becomes there, when that is worth saying — "Thread". */
  detail?: string
  /** The message already has a post on this account. */
  already: boolean
  run: () => void
}

/** One of today's duplicate targets, for "Duplicate without linking". */
export type DuplicateRow = { key: string; label: string; run: () => void }

/**
 * Adapt (CON-639): where "Duplicate into draft" was, and on the strip. One
 * row per account — a pick makes an adaptation there and opens it — then the
 * several-platforms dialog, and "Duplicate without linking", today's copy
 * with its own list, for a copy that is not an adaptation.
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
  unlinked?: DuplicateRow[]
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
            <CopyIcon />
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
          <DropdownMenuItem
            key={row.key}
            disabled={row.already}
            onSelect={row.run}
          >
            <span className="min-w-0 truncate">{row.label}</span>
            {(row.already || row.detail) && (
              <span className="ml-auto pl-4 text-xs text-tertiary-foreground">
                {row.already
                  ? t('posts.adaptations.adapt.already')
                  : row.detail}
              </span>
            )}
          </DropdownMenuItem>
        ))}
        {onSeveral && (
          <DropdownMenuItem onSelect={onSeveral}>
            <StackIcon />
            <span>{t('posts.adaptations.adapt.several')}</span>
          </DropdownMenuItem>
        )}
        {unlinked && unlinked.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                <CopyIcon />
                <span>{t('posts.adaptations.adapt.unlinked')}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {unlinked.map((row) => (
                  <DropdownMenuItem key={row.key} onSelect={row.run}>
                    <span>{row.label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
