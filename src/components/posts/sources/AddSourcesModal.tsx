import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { ModalContainer } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { AssetGlyph } from '@/components/content/AssetGlyph'
import { useAssetList } from '@/hooks/useContent'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { retrievability } from '@/lib/campaignSources'
import { formatNumber } from '@/lib/intl'
import { pageUrlLabel } from '@/lib/webPageUrl'
import { cn, formatTitle } from '@/lib'
import type { AssetListItem } from '@/types/assetList'
import { awaiting } from '@/lib/fetched'

type Props = {
  onClose: () => void
  /** Already on the post — listed, ticked, and inert. */
  attachedIds: string[]
  onAdd: (assets: AssetListItem[]) => void
}

/**
 * Choose documents the post should read from.
 *
 * This reaches the whole content bank rather than the campaign's own set, and
 * anything picked here joins the campaign too. The alternative — a post that
 * reads a document its campaign has never heard of — makes the two disagree
 * about what exists, and the campaign is the thing that generates the next
 * post. One truth is worth more than the tidiness of keeping the bank out of a
 * campaign's reach.
 *
 * It is mounted only while open — hence no `isOpen` prop — so a post editor
 * never reads the bank for a card that needs nothing from it (the server
 * hydrates a post's own documents onto the post), and the search box and the
 * ticks start empty every time, with no effect to reset them.
 *
 * The search is the Assets query's `title` (CON-374), a page at a time, so
 * the picker reaches a bank of thousands without loading it. What has been
 * ticked is remembered as rows, because a later search can scroll a ticked
 * document out of the list before Add is pressed.
 */
export function AddSourcesModal({ onClose, attachedIds, onAdd }: Props) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 250)
  const list = useAssetList(
    useMemo(
      () => ({
        ...(search ? { title: search } : {}),
        sort: '-updated_at',
      }),
      [search],
    ),
  )
  const assetsQuery = list.query
  const visible = list.rows
  const [picked, setPicked] = useState<Map<string, AssetListItem>>(new Map())
  const scroller = useRef<HTMLDivElement>(null)

  const held = useMemo(() => new Set(attachedIds), [attachedIds])

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight > 200) return
    if (assetsQuery.hasNextPage && !assetsQuery.isFetchingNextPage)
      void assetsQuery.fetchNextPage()
  }

  const toggle = (asset: AssetListItem) =>
    setPicked((prev) => {
      const next = new Map(prev)
      if (next.has(asset.id)) next.delete(asset.id)
      else next.set(asset.id, asset)
      return next
    })

  const handleAdd = () => {
    const chosen = [...picked.values()]
    if (chosen.length === 0) return
    onAdd(chosen)
    onClose()
  }

  return (
    <ModalContainer
      isOpen
      onClose={onClose}
      title={t('posts.sources.picker.title')}
      size="large"
    >
      {/* The modal grows with its content and the list is what is capped,
          rather than the modal taking a height and the list dividing it up:
          a percentage height through three flex ancestors is how the rows
          ended up rendering past the panel's own edge. */}
      <div className="flex flex-col gap-4">
        <p className="shrink-0 text-sm text-tertiary-foreground">
          {t('posts.sources.picker.explainer')}
        </p>

        <div className="flex h-10 shrink-0 items-center gap-2 border-b-2 border-quaternary bg-input-secondary px-3">
          <MagnifyingGlassIcon className="size-4 shrink-0 text-secondary-foreground" />
          <Input
            variant="search"
            inputSize="default"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('posts.sources.picker.search')}
            aria-label={t('posts.sources.picker.searchLabel')}
            className="px-0"
          />
          {query !== '' && (
            <Button
              variant="ghost"
              size="xsIcon"
              aria-label={t('posts.media.fromAssets.clearSearch')}
              onClick={() => setQuery('')}
            >
              <XIcon />
            </Button>
          )}
        </div>

        <div
          ref={scroller}
          onScroll={onScroll}
          className="max-h-[50vh] min-h-30 overflow-y-auto"
        >
          {/* `awaiting`, not `isLoading` — see `lib/fetched`. "There is
              nothing in the content bank yet", below, is the claim this
              branch protects. */}
          {awaiting(assetsQuery) ? (
            <div className="flex h-30 items-center justify-center">
              <Spinner tone="onSurface" />
            </div>
          ) : assetsQuery.isError ? (
            <p className="py-8 text-center text-sm text-destructive">
              {t('posts.sources.picker.error')}
            </p>
          ) : visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-tertiary-foreground">
              {query !== ''
                ? t('posts.sources.picker.noMatch')
                : t('posts.sources.picker.empty')}
            </p>
          ) : (
            <ul className="flex flex-col">
              {visible.map((asset) => (
                <AssetChoice
                  key={asset.id}
                  asset={asset}
                  attached={held.has(asset.id)}
                  checked={held.has(asset.id) || picked.has(asset.id)}
                  onToggle={() => toggle(asset)}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleAdd} disabled={picked.size === 0}>
            {picked.size > 0
              ? t('posts.sources.picker.addCount', {
                  n: formatNumber(picked.size),
                })
              : t('posts.media.fromAssets.add')}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/**
 * One row in the picker.
 *
 * A document already on the post stays in the list rather than being filtered
 * out — a picker that hides what you already have makes you wonder whether you
 * have it. It is ticked and inert, and says so.
 *
 * The second line answers "can it actually be read from": a `failed` or
 * `partial` document is skipped by retrieval outright, so adding one is a
 * no-op the user would otherwise only discover by the assistant never citing
 * it.
 */
function AssetChoice({
  asset,
  attached,
  checked,
  onToggle,
}: {
  asset: AssetListItem
  attached: boolean
  checked: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const reach = retrievability(asset.status)
  const provisional = asset.type === 'URL' && asset.source_url === asset.title
  const label = provisional
    ? pageUrlLabel(asset.title)
    : formatTitle(asset.title)

  return (
    <li>
      <label
        className={cn(
          'flex items-center gap-3 border-b border-quaternary px-1 py-2.5',
          attached
            ? 'cursor-default opacity-60'
            : 'cursor-pointer hover:bg-secondary',
        )}
      >
        <Checkbox
          checked={checked}
          disabled={attached}
          onCheckedChange={onToggle}
          aria-label={label}
        />
        <AssetGlyph asset={asset} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm text-foreground">{label}</span>
          <span className="flex items-center gap-2 truncate text-xs text-tertiary-foreground">
            {asset.source_url && !provisional && (
              <span className="truncate">{pageUrlLabel(asset.source_url)}</span>
            )}
            <span className="shrink-0">
              {t(`content.list.kind.${asset.kind}`)}
            </span>
          </span>
        </span>
        {attached ? (
          <span className="shrink-0 text-xs text-tertiary-foreground">
            {t('posts.sources.picker.alreadyAdded')}
          </span>
        ) : reach === 'never' ? (
          <span className="shrink-0 text-xs text-warning">
            {t('posts.sources.unreadable')}
          </span>
        ) : reach === 'waiting' ? (
          <span className="shrink-0 text-xs text-tertiary-foreground">
            {t('posts.sources.reading')}
          </span>
        ) : null}
      </label>
    </li>
  )
}
