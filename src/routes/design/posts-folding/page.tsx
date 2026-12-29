import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PostSelectionLine } from '@/components/campaigns/BulkActionsBar'
import {
  PostsFilterBar,
  PostsFoldCount,
  PostsFoldSwitch,
  PostsGroupMenu,
} from '@/components/campaigns/postsFilter/PostsFilterBar'
import { PostsTable } from '@/components/tables/postsTable'
import { campaignKey } from '@/hooks/useCampaigns'
import { usePostsFoldLine } from '@/hooks/usePostsTableFold'
import {
  EMPTY_POST_FILTER,
  isPostFilterActive,
  type PostFilter,
  type PostGrouping,
} from '@/lib/postFilter'
import type { Post } from '@/types/posts'
import { ALL_POSTS, CAMPAIGN_ID, CAMPAIGN_NAME, TICKED } from './-fixtures'

/** A query client per frame, seeded with the campaign the table reads. */
function seededClient() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  qc.setQueryData(campaignKey(CAMPAIGN_ID), {
    id: CAMPAIGN_ID,
    name: CAMPAIGN_NAME,
    language: 'en',
    target_platforms: [],
  })
  return qc
}

/** What the list endpoint would answer for the Adaptations clause. */
function matching(filter: PostFilter): Post[] {
  switch (filter.adaptations) {
    case 'in_set':
      return ALL_POSTS.filter((p) => p.piece)
    case 'originals':
      return ALL_POSTS.filter((p) => p.piece?.is_original)
    case 'adaptations':
      return ALL_POSTS.filter((p) => p.piece && !p.piece.is_original)
    case 'none':
      return ALL_POSTS.filter((p) => !p.piece)
    default:
      return ALL_POSTS
  }
}

/**
 * A campaign's list as its route draws it: the filter line — or, with posts
 * ticked, the selection line in its place — over the table.
 */
function ListFrame({
  folding: initialFolding = true,
  filter: initialFilter = EMPTY_POST_FILTER,
  grouping: initialGrouping = 'status',
  ticked: initialTicked = [],
  height = 640,
}: {
  folding?: boolean
  filter?: PostFilter
  grouping?: PostGrouping
  ticked?: string[]
  height?: number
}) {
  const [folding, setFolding] = useState(initialFolding)
  const [filter, setFilter] = useState(initialFilter)
  const [grouping, setGrouping] = useState(initialGrouping)
  const [selectedIds, setSelectedIds] = useState(new Set(initialTicked))
  const rows = useMemo(() => matching(filter), [filter])
  const filtered = isPostFilterActive(filter)
  const foldLine = usePostsFoldLine(ALL_POSTS, rows, folding)
  const selected = rows.filter((p) => selectedIds.has(p.id))

  const toggleRow = useCallback(
    (id: string) =>
      setSelectedIds((prev) => {
        const next = new Set(prev)
        if (!next.delete(id)) next.add(id)
        return next
      }),
    [],
  )
  const toggleRows = useCallback(
    (ids: readonly string[], tick: boolean) =>
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const id of ids) {
          if (tick) next.add(id)
          else next.delete(id)
        }
        return next
      }),
    [],
  )
  const toggleAll = useCallback(
    () =>
      setSelectedIds((prev) =>
        rows.every((p) => prev.has(p.id))
          ? new Set<string>()
          : new Set(rows.map((p) => p.id)),
      ),
    [rows],
  )
  const clear = useCallback(() => setSelectedIds(new Set()), [])
  const noop = useCallback(() => {}, [])

  return (
    <div className="flex flex-col bg-primary px-6" style={{ height }}>
      <div className="shrink-0 pt-3 pb-2">
        {selected.length > 0 ? (
          <PostSelectionLine
            posts={selected}
            onClear={clear}
            onApply={async () => 0}
            onDelete={async () => 0}
            onUnlink={async () => 0}
          />
        ) : (
          <PostsFilterBar
            campaignId={CAMPAIGN_ID}
            filter={filter}
            onChange={setFilter}
            total={rows.length}
            totalUnfiltered={ALL_POSTS.length}
            originals={foldLine.originals}
            rows={foldLine.rows}
            showCount={filtered}
            end={
              <div className="flex items-center gap-4">
                <PostsGroupMenu
                  grouping={grouping}
                  onChange={setGrouping}
                  scoped
                />
                {foldLine.offered && (
                  <PostsFoldSwitch folding={folding} onChange={setFolding} />
                )}
                {!filtered && foldLine.rows !== undefined && (
                  <PostsFoldCount posts={rows.length} rows={foldLine.rows} />
                )}
              </div>
            }
          />
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <PostsTable
          posts={rows}
          campaignId={CAMPAIGN_ID}
          onDelete={noop}
          onShowWarnings={noop}
          selectedIds={selectedIds}
          onToggleRow={toggleRow}
          onToggleRows={toggleRows}
          onToggleAll={toggleAll}
          onClearSelection={clear}
          grouping={grouping}
          folding={folding}
          foldScope={JSON.stringify(filter)}
        />
      </div>
    </div>
  )
}

function Frame(props: Parameters<typeof ListFrame>[0]) {
  const [client] = useState(seededClient)
  return (
    <QueryClientProvider client={client}>
      <ListFrame {...props} />
    </QueryClientProvider>
  )
}

function Section({
  n,
  title,
  note,
  children,
}: {
  n: string
  title: string
  note: string
  children: ReactNode
}) {
  return (
    <section data-section={n} className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="flex items-center gap-3 text-lg font-medium text-foreground">
          <span className="flex size-7 items-center justify-center border border-foreground text-sm">
            {n}
          </span>
          {title}
        </h2>
        <p className="max-w-3xl text-sm text-secondary-foreground">{note}</p>
      </header>
      {children}
    </section>
  )
}

export function PostsFoldingHarness() {
  return (
    <div className="flex min-h-screen flex-col gap-12 bg-secondary p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium text-foreground">
          CON-640 · An original and its adaptations in the posts list
        </h1>
        <p className="text-sm text-secondary-foreground">
          The real components on fixtures: 24 posts, three of them messages (5,
          3 and 2 posts). The caret or → opens a folded row, ← closes it; tick a
          folded row&apos;s box for the selection line.
        </p>
      </header>

      <Section
        n="1"
        title="Folded"
        note="Each message is one row in its original's group: the count, the statuses added up, where it goes out and the span of its dates. The line says 24 posts · 17 rows."
      >
        <Frame />
      </Section>

      <Section
        n="2"
        title="A filter that leaves posts out"
        note="Adaptations only: the boards' message reads 4 of 5 and leads with its earliest adaptation; opened, it ends in what the filter left out. The quote's one adaptation stands alone with its platform stack."
      >
        <Frame
          filter={{ ...EMPTY_POST_FILTER, adaptations: 'adaptations' }}
          height={420}
        />
      </Section>

      <Section
        n="3"
        title="Ticking"
        note="Two of the boards' five ticked: the folded row's box is partly ticked, the line counts posts and offers Unlink."
      >
        <Frame ticked={TICKED} grouping="none" height={420} />
      </Section>

      <Section
        n="4"
        title="Folding off"
        note="Every post its own row, as before; a post in a message carries its platforms after the title."
      >
        <Frame folding={false} grouping="none" height={560} />
      </Section>
    </div>
  )
}
