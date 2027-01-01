import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { counted, formatNumber } from '@/lib/intl'
import { takesType } from '@/lib/campaignTarget'
import { contentLimitFor } from '@/lib/platformLimits'
import { connectedAccounts, getPostTypeLabel } from '@/lib/platformDictionary'
import { charCount } from '@/lib/socialText'
import { duplicateTargets, threadCap } from '@/lib/threadSplit'
import { SEQUENCE_SLUG } from '@/lib/threadSequence'
import { adaptTargets } from '@/lib/adaptTargets'
import {
  adaptOutcomes,
  MAX_ADAPT_TARGETS,
  spreadRange,
  targetKey,
  type RowOutcome,
} from '@/lib/adaptDialog'
import { refreshAdaptations } from '@/lib/adaptationsCache'
import { useAdaptPosts, useAdaptPreview } from '@/hooks/useAdaptations'
import { useCampaign } from '@/hooks/useCampaigns'
import { postKey } from '@/hooks/usePost'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { getPost, postErrorCode } from '@/services/api/posts'
import type {
  AdaptMode,
  AdaptSchedule,
  AdaptTarget,
} from '@/services/api/posts'
import { ApiError } from '@/services/api/errors'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { ChoiceRow } from '@/components/ui/choice-row'
import { ModalContainer } from '@/components/ui/modal'
import { TextSelect } from '@/components/ui/text-select'
import { Spinner } from '@/components/ui/spinner'
import { TickBox } from '@/components/ui/tick-box'
import {
  formatPieceDay,
  formatPieceWhen,
} from '@/components/campaigns/calendar/pieceCopy'

/** One account the dialog offers. */
type AccountRow = {
  key: string
  /** Sent as it is, with the row's type (`typeOf`) put on it. */
  target: AdaptTarget
  platform: string
  account: string
  avatarUrl: string | null
  /** What it becomes unless changed: the copy rule's pick (`copyType`). */
  defaultType: string
  /** The types its dropdown offers: the platform's the campaign allows. */
  types: { id: string; displayValue: string }[]
  already: boolean
}

/**
 * "Adapt to other platforms" (CON-639): drafts for several accounts at once,
 * written for each platform or copied, and dated after the original. Opened
 * from an adaptation it still adapts the original — the server does whichever
 * post it is given — and the subtitle says which.
 *
 * Exported for the calendars too: it loads the original and the campaign
 * itself, so it needs no route around it.
 */
export function AdaptDialog({
  originalPostId,
  campaignId,
  openPostId,
  onClose,
}: {
  originalPostId: string
  campaignId: string
  /** The post open in an editor behind the dialog, patched, not refetched. */
  openPostId?: string
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const original = useQuery({
    queryKey: postKey(originalPostId),
    queryFn: () => getPost(originalPostId),
    // Open in the editor, the cached copy is the newest there is; a refetch
    // would land over the author's unsaved words.
    staleTime: Infinity,
  }).data
  const campaign = useCampaign(campaignId).data
  const catalog = usePlatformCatalog()

  const scope = {
    campaignId,
    piece: original?.piece,
    openPostId,
  }
  const open = useRef(true)
  const adapt = useAdaptPosts(scope, originalPostId, () => open.current)

  // Every connected account on the campaign's platforms, in the campaign's
  // order; a platform with two accounts is two rows.
  const rows = useMemo<AccountRow[]>(() => {
    if (!original || !campaign) return []
    const order = campaign.target_platforms.map((tp) => tp.id)
    const entry = (id: string) =>
      campaign.target_platforms.find((tp) => tp.id === id)
    const accountsOf = (id: string) => {
      const view = catalog.views.find((v) => v.platform.id === id)
      return view ? connectedAccounts(view) : []
    }
    const targets = duplicateTargets({
      sourcePlatformId: original.platform_id,
      sourceType: original.platform_post_type,
      campaignPlatformIds: order,
      length: charCount(original.content),
      takesThread: (id) =>
        !!catalog.row(id)?.supported_post_types.includes(SEQUENCE_SLUG) &&
        takesType(entry(id)?.post_types, SEQUENCE_SLUG),
      singleLimit: (id) =>
        contentLimitFor(catalog.row(id)?.text_constraints, ''),
      // The dropdown's own set, so the default is always one it offers.
      typesOf: (id) =>
        (catalog.row(id)?.supported_post_types ?? []).filter((slug) =>
          takesType(entry(id)?.post_types, slug),
        ),
    }).sort((a, b) => order.indexOf(a.platformId) - order.indexOf(b.platformId))
    return adaptTargets({
      targets,
      accountsOf,
      piece: original.piece,
      self: {
        platformId: original.platform_id,
        accountId: original.social_account_id,
      },
    })
      .filter((target) => target.accountId)
      .map((target) => {
        const info = catalog.resolve(target.platformId)
        const account = accountsOf(target.platformId).find(
          (a) => a.id === target.accountId,
        )
        const sent: AdaptTarget = {
          platform_id: target.platformId,
          social_account_id: target.accountId,
        }
        // What the platform publishes and the campaign allows there — an
        // empty selection is no restriction (`lib/campaignTarget`) — so an
        // unknown type is never sent (`invalid_post_type`).
        const types = (
          catalog.row(target.platformId)?.supported_post_types ?? []
        )
          .filter((slug) =>
            takesType(entry(target.platformId)?.post_types, slug),
          )
          .map((slug) => ({
            id: slug,
            displayValue: getPostTypeLabel(info, slug),
          }))
        const offered = types.some((type) => type.id === target.postType)
        return {
          key: targetKey(sent),
          target: sent,
          platform: info?.name ?? '',
          account: account ? account.display_name || account.username : '',
          avatarUrl: account?.avatar_url || null,
          defaultType: offered ? target.postType : (types[0]?.id ?? ''),
          types,
          already: target.already,
        }
      })
  }, [original, campaign, catalog])

  // A type picked on a row, by its key; the rest keep their default.
  const [picked, setPicked] = useState<Record<string, string>>({})
  const typeOf = (row: AccountRow) => picked[row.key] ?? row.defaultType
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  const emptyBody = !original?.content.trim()
  const dated = !!original?.scheduled_at
  const [mode, setMode] = useState<AdaptMode | null>(null)
  const [schedule, setSchedule] = useState<AdaptSchedule | null>(null)
  // The defaults wait for the original: write, unless there is nothing to
  // write from; spread, unless it has no date to spread after.
  const how: AdaptMode = mode ?? (emptyBody ? 'copy' : 'rewrite')
  const when: AdaptSchedule = schedule ?? (dated ? 'spread' : 'unscheduled')

  const [outcomes, setOutcomes] = useState<Record<string, RowOutcome>>({})
  const [problem, setProblem] = useState<string | null>(null)

  // What goes next: the ticked rows not made already.
  // Memoised: the dry run is keyed on it, through a debounce that would
  // otherwise take a new array every render and keep re-rendering.
  const pending = useMemo(
    () =>
      rows
        .filter(
          (r) => ticked.has(r.key) && outcomes[r.key]?.state !== 'created',
        )
        .map((r) => {
          const type = picked[r.key] ?? r.defaultType
          return {
            ...r,
            target: { ...r.target, ...(type && { post_type: type }) },
          }
        }),
    [rows, ticked, outcomes, picked],
  )
  const retrying = pending.some((r) => outcomes[r.key]?.state === 'failed')
  const full = ticked.size >= MAX_ADAPT_TARGETS

  // The spread's dates, from a free dry run of what is ticked.
  const previewTargets = useDebouncedValue(
    useMemo(() => pending.map((r) => r.target), [pending]),
    300,
  )
  const preview = useAdaptPreview(
    originalPostId,
    previewTargets,
    when === 'spread' && dated,
  )
  const range = preview.data ? spreadRange(preview.data.drafts) : null
  // The type the dry run resolved a row to, where it differs from the one
  // picked — a thread that fits in one post comes back a single post. Only
  // an answer to the type picked now counts: the dry run is debounced, and
  // one for the type before would say the wrong thing.
  const asked = new Map(
    previewTargets.map((target) => [targetKey(target), target.post_type]),
  )
  const resolvedFor = (row: AccountRow) => {
    const draft = preview.data?.drafts.find(
      (d) => targetKey(d.target) === row.key,
    )
    const type = draft?.target.post_type
    return type && asked.get(row.key) === typeOf(row) && type !== typeOf(row)
      ? (row.types.find((option) => option.id === type)?.displayValue ?? type)
      : null
  }

  const toggle = (key: string) =>
    setTicked((prev) => {
      const next = new Set(prev)
      if (!next.delete(key)) next.add(key)
      return next
    })

  const close = () => {
    open.current = false
    onClose()
  }

  const run = () => {
    const sent = pending.map((r) => r.target)
    if (sent.length === 0) return
    setProblem(null)
    adapt.mutate(
      { targets: sent, mode: how, schedule: when },
      {
        // Only while the dialog is open (the hook toasts the counts): a call's
        // own callbacks don't run once it has closed.
        onSuccess: (result) => {
          if (result.failed.length === 0) return close()
          setOutcomes((prev) => ({ ...prev, ...adaptOutcomes(sent, result) }))
        },
        onError: (err) => {
          const failure = refusal(err)
          if (failure.rows)
            setOutcomes((prev) => ({ ...prev, ...failure.rows }))
          if (failure.message) setProblem(failure.message)
          if (failure.refresh)
            void refreshAdaptations(qc, {
              campaignId,
              memberIds: [originalPostId],
              openPostId,
            })
        },
      },
    )

    /** A whole request refused: a line for the dialog, or rows to mark. */
    function refusal(err: unknown): {
      message?: string
      rows?: Record<string, RowOutcome>
      refresh?: boolean
    } {
      const code = postErrorCode(err)
      const target =
        err instanceof ApiError
          ? (err.body?.target as AdaptTarget | undefined)
          : undefined
      switch (code) {
        case 'usage_limit_exceeded':
          return { message: t('posts.adaptations.errors.limitAdapt') }
        case 'too_many_targets':
          return { message: t('posts.adaptations.dialog.max') }
        case 'no_targets':
          return { message: t('posts.adaptations.errors.noTargets') }
        case 'post_not_found':
          return { message: t('posts.adaptations.errors.gone') }
        case 'account_already_in_piece':
          return {
            rows: Object.fromEntries(
              sent.map((s) => [targetKey(s), { state: 'failed', code }]),
            ),
            refresh: true,
          }
        case 'account_unavailable':
        case 'invalid_platform':
        case 'invalid_post_type':
          if (target)
            return {
              rows: { [targetKey(target)]: { state: 'failed', code } },
              refresh: code === 'account_unavailable',
            }
      }
      return { message: t('posts.adaptations.errors.adapt') }
    }
  }

  const running = adapt.isPending
  const originalPlatform = original
    ? (catalog.resolve(original.platform_id)?.name ?? '')
    : ''
  const offered = rows.filter((r) => !r.already)
  const buttonLabel = running
    ? how === 'rewrite'
      ? t('posts.adaptations.dialog.writing', counted(pending.length))
      : t('posts.adaptations.dialog.copying')
    : retrying
      ? t('posts.adaptations.dialog.retry', counted(pending.length))
      : t('posts.adaptations.dialog.create', counted(pending.length))

  return (
    <ModalContainer
      isOpen
      onClose={close}
      title={t('posts.adaptations.dialog.title')}
      size="default"
    >
      <div className="flex flex-col gap-5">
        {original && (
          <p className="text-sm text-secondary-foreground">
            {t('posts.adaptations.dialog.subtitle', {
              platform: originalPlatform,
              title: original.title.trim(),
            })}
          </p>
        )}

        <section className="flex flex-col gap-2">
          <SmallHeading>{t('posts.adaptations.dialog.accounts')}</SmallHeading>
          {original && campaign && offered.length === 0 ? (
            <p className="text-sm text-secondary-foreground">
              {t('posts.adaptations.dialog.none')}{' '}
              <Link to="/workspace-settings" className="underline">
                {t('posts.adaptations.dialog.noneLink')}
              </Link>
            </p>
          ) : (
            <ul role="group" className="flex flex-col divide-y divide-border">
              {rows.map((row) => {
                const outcome = outcomes[row.key]
                const created = outcome?.state === 'created'
                const capped = full && !ticked.has(row.key) && !row.already
                const locked = row.already || capped || running || created
                const reason = row.already
                  ? t('posts.adaptations.adapt.already')
                  : outcome?.state === 'failed'
                    ? failedReason(t, outcome)
                    : capped
                      ? t('posts.adaptations.dialog.max')
                      : undefined
                const id = `adapt-${row.key}`
                return (
                  <li
                    key={row.key}
                    className={cn(
                      'flex min-h-11 items-center gap-3 py-1.5',
                      (row.already || capped) && 'opacity-60',
                    )}
                  >
                    {running && ticked.has(row.key) && !created ? (
                      <Spinner tone="onSurface" className="size-3.5" />
                    ) : created ? (
                      <CheckIcon
                        aria-hidden
                        weight="bold"
                        className="size-3.5 text-positive"
                      />
                    ) : (
                      <TickBox
                        id={id}
                        checked={row.already || ticked.has(row.key)}
                        disabled={locked}
                        onCheckedChange={() => toggle(row.key)}
                        aria-describedby={reason ? `${id}-why` : undefined}
                      />
                    )}
                    <AccountAvatar
                      src={row.avatarUrl}
                      name={row.account || row.platform}
                      platform={catalog.resolve(row.target.platform_id)}
                      size="sm"
                    />
                    <label
                      htmlFor={id}
                      className="min-w-0 flex-1 truncate text-sm text-foreground"
                    >
                      {t('posts.adaptations.dialog.account', {
                        platform: row.platform,
                        account: row.account,
                      })}
                    </label>
                    {created ? (
                      <Link
                        to="/campaigns/$campaignId/posts/$postId"
                        params={{ campaignId, postId: outcome.postId }}
                        className="text-xs underline"
                      >
                        {t('posts.adaptations.dialog.open')}
                      </Link>
                    ) : (
                      <>
                        {reason && (
                          <span
                            id={`${id}-why`}
                            className={cn(
                              'text-xs',
                              outcome?.state === 'failed'
                                ? 'text-destructive'
                                : 'text-tertiary-foreground',
                            )}
                          >
                            {reason}
                          </span>
                        )}
                        {ticked.has(row.key) && resolvedFor(row) && (
                          <span className="text-xs text-tertiary-foreground">
                            {t('posts.adaptations.dialog.resolvesTo', {
                              type: resolvedFor(row),
                            })}
                          </span>
                        )}
                        {/* The type it becomes, as 5.1-A draws it; an
                            adapted account says so in its place. */}
                        {!row.already && row.types.length > 0 && (
                          <TextSelect
                            variant="default"
                            size="sm"
                            className="w-36 shrink-0"
                            ariaLabel={t('posts.adaptations.dialog.typeFor', {
                              platform: row.platform,
                              account: row.account,
                            })}
                            value={typeOf(row)}
                            onValueChange={(type) =>
                              setPicked((prev) => ({
                                ...prev,
                                [row.key]: type,
                              }))
                            }
                            elements={row.types}
                            disabled={locked}
                          />
                        )}
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <SmallHeading>{t('posts.adaptations.dialog.how')}</SmallHeading>
          <div
            role="radiogroup"
            aria-label={t('posts.adaptations.dialog.how')}
            className="flex flex-col gap-2"
          >
            <ChoiceRow
              selected={how === 'rewrite'}
              onSelect={() => setMode('rewrite')}
              disabled={emptyBody || running}
              title={t('posts.adaptations.dialog.rewrite')}
              body={
                emptyBody
                  ? t('posts.adaptations.dialog.emptyBody')
                  : t('posts.adaptations.dialog.rewriteHint')
              }
            />
            <ChoiceRow
              selected={how === 'copy'}
              onSelect={() => setMode('copy')}
              disabled={running}
              title={t('posts.adaptations.dialog.copy')}
              body={t('posts.adaptations.dialog.copyHint')}
            />
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <SmallHeading>{t('posts.adaptations.dialog.when')}</SmallHeading>
          <div
            role="radiogroup"
            aria-label={t('posts.adaptations.dialog.when')}
            className="flex flex-col gap-2"
          >
            <ChoiceRow
              selected={when === 'spread'}
              onSelect={() => setSchedule('spread')}
              disabled={!dated || running}
              title={t('posts.adaptations.dialog.spread')}
              body={
                !dated
                  ? t('posts.adaptations.dialog.noDate')
                  : range
                    ? t('posts.adaptations.dialog.spreadLine', {
                        from: formatPieceWhen(range.first, i18n.language),
                        to: formatPieceDay(range.last, i18n.language),
                      })
                    : t('posts.adaptations.dialog.spreadPending')
              }
            />
            <ChoiceRow
              selected={when === 'same_time'}
              onSelect={() => setSchedule('same_time')}
              disabled={!dated || running}
              title={t('posts.adaptations.dialog.sameTime')}
              body={dated ? '' : t('posts.adaptations.dialog.noDate')}
            />
            <ChoiceRow
              selected={when === 'unscheduled'}
              onSelect={() => setSchedule('unscheduled')}
              disabled={running}
              title={t('posts.adaptations.dialog.unscheduled')}
              body=""
            />
          </div>
        </section>

        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant="defaultInverted"
            onClick={run}
            disabled={pending.length === 0}
            loading={running}
            aria-live="polite"
          >
            {buttonLabel}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/** Why a row wasn't made, in words; never the raw code. */
function failedReason(
  t: TFunction,
  { code, maxPosts }: { code: string; maxPosts?: number },
): string {
  switch (code) {
    case 'account_already_in_piece':
    case 'usage_limit_exceeded':
    case 'writer_failed':
    case 'timeout':
    case 'account_unavailable':
    case 'invalid_platform':
    case 'invalid_post_type':
      return t(`posts.adaptations.dialog.failed.${code}`)
    // Duplicate's wording, with the cap the server named (CON-657).
    case 'thread_too_long':
      return t('posts.duplicate.tooLong', {
        max: formatNumber(threadCap(maxPosts)),
      })
    default:
      return t('posts.adaptations.dialog.failed.internal')
  }
}
