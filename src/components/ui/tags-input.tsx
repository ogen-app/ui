import { useTranslation } from 'react-i18next'
import * as React from 'react'

import { cn } from '@/lib'
import { Skeleton } from '@/components/ui/skeleton'
import { XIcon } from '@phosphor-icons/react'
import { ZIndex } from '@/config/zIndex'
import type { Tag } from '@/types/content'
import { useCreateTag, useTags } from '@/hooks/useTags'
import { Button } from '@/components/ui/button'

/** The field box itself — worn by the real input and by its loading state. */
const FIELD_CLASS =
  'flex flex-wrap items-center gap-1.5 min-h-10 bg-input rounded-none border-b-1 border-quaternary px-3 py-1.5'

type TagsInputProps = {
  value: string[]
  onChange: (ids: string[]) => void
  placeholder?: string
  disabled?: boolean
  id?: string
  className?: string
}

export function TagsInput({
  value,
  onChange,
  placeholder,
  disabled,
  id,
  className,
}: TagsInputProps) {
  const { t } = useTranslation()
  const { data: tags, isPending: tagsPending } = useTags()
  const { mutateAsync: createTag, isPending: isCreating } = useCreateTag()

  const [query, setQuery] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [highlight, setHighlight] = React.useState(0)
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  const byId = React.useMemo(() => {
    const m = new Map<string, Tag>()
    for (const tag of tags ?? []) m.set(tag.id, tag)
    return m
  }, [tags])

  const selected: Tag[] = value
    .map((id) => byId.get(id))
    .filter((tag): tag is Tag => !!tag)

  const q = query.trim()
  const qLower = q.toLowerCase()

  const exactMatch = React.useMemo(
    () =>
      q === ''
        ? null
        : ((tags ?? []).find((tag) => tag.name.toLowerCase() === qLower) ??
          null),
    [tags, q, qLower],
  )
  // The tag typed in full is on the field already, so there is nothing to add.
  const taken = !!exactMatch && value.includes(exactMatch.id)

  const suggestions = React.useMemo(() => {
    const selectedSet = new Set(value)
    const all = (tags ?? []).filter((tag) => !selectedSet.has(tag.id))
    if (q === '') return all.slice(0, 8)
    // The tag typed in full leads, so Enter takes it over one containing it.
    return all
      .filter((tag) => tag.name.toLowerCase().includes(qLower))
      .sort((a, b) => Number(b === exactMatch) - Number(a === exactMatch))
      .slice(0, 8)
  }, [tags, value, q, qLower, exactMatch])

  const showCreate = q !== '' && !exactMatch
  const optionCount = suggestions.length + (showCreate ? 1 : 0)

  // Nothing is highlighted while the typed tag is taken: Enter must not add a
  // longer one nobody chose. The arrows still reach them.
  React.useEffect(() => {
    setHighlight(taken ? -1 : 0)
  }, [query, open, taken])

  // The field as it is now, for a create that answers after it has changed.
  const latest = React.useRef({ value, onChange })
  React.useLayoutEffect(() => {
    latest.current = { value, onChange }
  })

  const addId = (id: string) => {
    const { value, onChange } = latest.current
    if (value.includes(id)) return
    onChange([...value, id])
  }

  const removeAt = (idx: number) => {
    const next = [...value]
    next.splice(idx, 1)
    onChange(next)
  }

  const handleCreate = async () => {
    if (q === '' || isCreating) return
    // If a selected tag already has this name, just clear the query.
    if (selected.some((tag) => tag.name.toLowerCase() === qLower)) {
      setQuery('')
      return
    }
    const created = await createTag({ name: q })
    addId(created.id)
    setQuery('')
  }

  const commitHighlight = () => {
    if (highlight < 0) {
      setQuery('')
      return
    }
    if (highlight < suggestions.length) {
      addId(suggestions[highlight].id)
      setQuery('')
      return
    }
    if (showCreate) {
      void handleCreate()
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitHighlight()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setHighlight((h) => Math.min(h + 1, Math.max(optionCount - 1, 0)))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      setHighlight((h) => Math.max(h - 1, 0))
      return
    }
    if (e.key === 'Escape') {
      // Used here when there is a list to close, so a dialog around the field
      // stays open: it listens on the document, which this doesn't reach.
      if (open && optionCount > 0) {
        e.preventDefault()
        e.stopPropagation()
      }
      setOpen(false)
      return
    }
    if (e.key === 'Backspace' && query === '' && value.length > 0) {
      e.preventDefault()
      removeAt(value.length - 1)
    }
  }

  // Until the tags are in, `value` can't be resolved to names — the field
  // would show an empty box for a post that has tags, and offer to create one
  // that already exists. It stays inert and says so instead.
  if (tagsPending) {
    return (
      <div className={cn('relative', className)}>
        <div className={FIELD_CLASS}>
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
      </div>
    )
  }

  return (
    <div className={cn('relative', className)}>
      <div
        className={cn(
          FIELD_CLASS,
          'cursor-text',
          'focus-within:border-foreground transition-[border-color] duration-300',
          disabled && 'opacity-50 pointer-events-none',
        )}
        onClick={() => inputRef.current?.focus()}
      >
        {selected.map((tag, i) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1.5 rounded-full bg-quaternary text-primary-foreground text-xs font-medium pl-2.5 pr-1 py-0.5"
          >
            {tag.name}
            <Button
              variant="ghost"
              size="xsIcon"
              className="rounded-full"
              onClick={(e) => {
                e.stopPropagation()
                removeAt(i)
              }}
              aria-label={t('common.tags.remove', { name: tag.name })}
              disabled={disabled}
            >
              <XIcon className="size-3" />
            </Button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={query}
          placeholder={
            selected.length === 0 ? (placeholder ?? t('common.tags.add')) : ''
          }
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // delay so option mousedown can register
            window.setTimeout(() => setOpen(false), 120)
          }}
          onKeyDown={onKeyDown}
          disabled={disabled}
          className="flex-1 min-w-[8ch] bg-transparent outline-none text-sm font-medium placeholder:text-tertiary-foreground"
        />
      </div>

      {open && optionCount > 0 && (
        <ul
          style={{ zIndex: ZIndex.popover }}
          className="absolute left-0 right-0 top-[calc(100%+2px)] bg-popover text-popover-foreground rounded-sm shadow-md py-1 max-h-64 overflow-y-auto"
        >
          {suggestions.map((tag, i) => (
            <li key={tag.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  addId(tag.id)
                  setQuery('')
                  inputRef.current?.focus()
                }}
                onMouseEnter={() => setHighlight(i)}
                className={cn(
                  'w-full text-left text-sm px-2 py-1.5 rounded-sm cursor-pointer',
                  highlight === i
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-secondary',
                )}
              >
                {tag.name}
              </button>
            </li>
          ))}
          {showCreate && (
            <li>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  void handleCreate()
                  inputRef.current?.focus()
                }}
                onMouseEnter={() => setHighlight(suggestions.length)}
                disabled={isCreating}
                className={cn(
                  'w-full text-left text-sm px-2 py-1.5 rounded-sm cursor-pointer disabled:opacity-60',
                  highlight === suggestions.length
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-secondary',
                )}
              >
                {t('common.tags.create', { name: q })}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
