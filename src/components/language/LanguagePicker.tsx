import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  CaretDownIcon,
  MagnifyingGlassIcon,
  TranslateIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { GroupLabel, OptionButton } from '@/components/ui/listbox-parts'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { selectTriggerVariants } from '@/components/ui/text-select'
import { useIsMobile } from '@/hooks/use-mobile'
import { useLanguages } from '@/hooks/useLanguages'
import { cn } from '@/lib'
import { counted } from '@/lib/intl'
import {
  findLanguage,
  languageSubName,
  orderForPicker,
  type LanguageMatch,
  foldText,
} from '@/lib/languages'
import type { Language } from '@/types/languages'

/**
 * The campaign language field (CON-613, boards 1, 2 and 5): a field-shaped
 * trigger naming the language in its own words, and a searchable list of the
 * languages the API writes in — the workspace's own first. Typing matches the
 * native name, the English name or the code, ignoring accents. A popover on a
 * desktop, a bottom sheet on a phone.
 *
 * A stored value the catalog doesn't know (a campaign the migration couldn't
 * read) shows as-is with a warning, so nobody mistakes it for a choice.
 */
export function LanguagePicker({
  id,
  value,
  onChange,
  disabled,
  className,
}: {
  id?: string
  /** The stored ISO 639-1 code; "" when none is picked. */
  value: string
  onChange: (code: string) => void
  disabled?: boolean
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const languages = useLanguages()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const all = languages.data?.languages
  const picked = findLanguage(all, value)
  const unknown = !picked && value !== '' && all !== undefined

  const pick = (code: string) => {
    setOpen(false)
    if (code !== value) onChange(code)
  }

  const trigger = (
    <button
      id={id}
      type="button"
      disabled={disabled}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-invalid={unknown || undefined}
      data-state={open ? 'open' : 'closed'}
      className={cn(
        selectTriggerVariants({ variant: 'default' }),
        'h-10 justify-start gap-2.5 pr-0 text-left',
        className,
      )}
    >
      <TranslateIcon className="size-4 text-tertiary-foreground" aria-hidden />
      {picked ? (
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate">{picked.native_name}</span>
          {languageSubName(picked, i18n.language) && (
            <span className="truncate font-normal text-secondary-foreground">
              {languageSubName(picked, i18n.language)}
            </span>
          )}
        </span>
      ) : unknown ? (
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate">“{value}”</span>
          <span className="truncate text-xs font-normal text-warning-ink">
            {t('languagePicker.unsupported')}
          </span>
        </span>
      ) : (
        <span className="truncate font-normal text-tertiary-foreground">
          {t('languagePicker.placeholder')}
        </span>
      )}
      <span className="ml-auto flex size-8 shrink-0 items-center justify-center">
        <CaretDownIcon className="size-4" aria-hidden />
      </span>
    </button>
  )

  const list = (
    <LanguageList
      languages={all}
      used={languages.data?.used_in_workspace ?? []}
      loading={languages.isPending}
      failed={languages.isError && all === undefined}
      onRetry={() => void languages.refetch()}
      value={value}
      onPick={pick}
      locale={i18n.language}
    />
  )

  if (isMobile) {
    return (
      <>
        <span onClick={() => !disabled && setOpen(true)}>{trigger}</span>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            ariaTitle={t('languagePicker.label')}
            className="max-h-[80vh] p-0"
          >
            {list}
          </SheetContent>
        </Sheet>
      </>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        showArrow={false}
        className="w-[380px] max-w-[calc(100vw-2rem)] p-0"
      >
        {list}
      </PopoverContent>
    </Popover>
  )
}

/** The search and the rows, shared by the popover and the bottom sheet. */
function LanguageList({
  languages,
  used,
  loading,
  failed,
  onRetry,
  value,
  onPick,
  locale,
}: {
  languages: Language[] | undefined
  used: string[]
  loading: boolean
  /** The catalog couldn't be read and none is cached: say so, offer Retry. */
  failed: boolean
  onRetry: () => void
  value: string
  onPick: (code: string) => void
  locale: string
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const total = languages?.length ?? 0
  const groups = useMemo(
    () => orderForPicker(languages ?? [], used, query),
    [languages, used, query],
  )
  // The same folding the matching uses, so a query that folds to nothing (a
  // lone combining mark) shows the whole list rather than "no matches".
  const filtering = foldText(query) !== ''

  // Arrows move between the rows, as a listbox's do; typing from a row goes
  // back to the search.
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rows = [
      ...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ??
        []),
    ]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = e.key === 'ArrowDown' ? at + 1 : at - 1
      if (next < 0) searchRef.current?.focus()
      else rows[Math.min(next, rows.length - 1)]?.focus()
    } else if (
      e.key.length === 1 &&
      e.key !== ' ' &&
      !e.metaKey &&
      !e.ctrlKey
    ) {
      // Space stays with the row: it presses the focused option, as on any
      // button.
      searchRef.current?.focus()
    }
  }

  const row = (lang: Language, match?: LanguageMatch | null) => {
    const sub = languageSubName(lang, locale)
    return (
      <OptionButton
        key={lang.code}
        selected={lang.code === value}
        onPick={() => onPick(lang.code)}
        title={
          match?.field === 'native'
            ? highlight(lang.native_name, match)
            : lang.native_name
        }
        sub={
          sub &&
          (match?.field === 'name' && sub === lang.name
            ? highlight(sub, match)
            : sub)
        }
        trailing={
          <span className="font-mono text-xs text-tertiary-foreground">
            {match?.field === 'code' ? highlight(lang.code, match) : lang.code}
          </span>
        }
      />
    )
  }

  return (
    <div className="flex w-full flex-col text-sm">
      <div className="flex items-center gap-2 border-b border-border px-2">
        <MagnifyingGlassIcon
          className="size-4 shrink-0 text-tertiary-foreground"
          aria-hidden
        />
        <Input
          ref={searchRef}
          autoFocus
          variant="search"
          inputSize="sm"
          className="px-0"
          value={query}
          placeholder={t('languagePicker.search', counted(total))}
          aria-label={t('languagePicker.search', counted(total))}
          aria-controls={listId}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'Enter') {
              const first =
                listRef.current?.querySelector<HTMLElement>('[role="option"]')
              if (!first) return
              e.preventDefault()
              if (e.key === 'Enter' && filtering) first.click()
              else first.focus()
            }
          }}
        />
      </div>

      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={t('languagePicker.label')}
        onKeyDown={onListKey}
        className="flex max-h-[min(26rem,50vh)] flex-col overflow-y-auto p-1"
      >
        {failed ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-3">
            <span>{t('languagePicker.loadFailed')}</span>
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={onRetry}
            >
              {t('languagePicker.retry')}
            </Button>
          </p>
        ) : loading ? (
          <p className="px-2 py-3 text-tertiary-foreground">
            {t('languagePicker.loading')}
          </p>
        ) : filtering ? (
          groups.matches.length > 0 ? (
            <div
              role="group"
              aria-label={t(
                'languagePicker.matches',
                counted(groups.matches.length),
              )}
            >
              <GroupLabel>
                {t('languagePicker.matches', counted(groups.matches.length))}
              </GroupLabel>
              {groups.matches.map(({ lang, match }) => row(lang, match))}
            </div>
          ) : (
            <p className="px-2 py-3 text-tertiary-foreground">
              {t('languagePicker.noMatch', { query: query.trim() })}
            </p>
          )
        ) : (
          <>
            {groups.used.length > 0 && (
              <div
                role="group"
                aria-label={t('languagePicker.usedInWorkspace')}
              >
                <GroupLabel>{t('languagePicker.usedInWorkspace')}</GroupLabel>
                {groups.used.map((lang) => row(lang))}
              </div>
            )}
            <div role="group" aria-label={t('languagePicker.all')}>
              <GroupLabel>{t('languagePicker.all')}</GroupLabel>
              {groups.rest.map((lang) => row(lang))}
            </div>
          </>
        )}
      </div>
      <p className="border-t border-border px-3 py-2 text-xs text-tertiary-foreground">
        {t('languagePicker.footer', counted(total))}
      </p>
    </div>
  )
}

/** The text with the matched span marked. */
function highlight(text: string, match: LanguageMatch): ReactNode {
  return (
    <>
      {text.slice(0, match.start)}
      <mark className="rounded-sm bg-accent/15 text-inherit">
        {text.slice(match.start, match.end)}
      </mark>
      {text.slice(match.end)}
    </>
  )
}
