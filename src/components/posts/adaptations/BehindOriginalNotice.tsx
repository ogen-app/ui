import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { formatDate } from '@/lib/intl'
import { behindBody, thisPost } from '@/lib/behindNotice'
import { isSubmitted } from '@/lib/postStatusMachine'
import { refreshAdaptations } from '@/lib/adaptationsCache'
import {
  NOT_BEHIND,
  useCarryOver,
  useKeepAsIs,
  useOriginalDiff,
} from '@/hooks/useAdaptations'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { NOT_IN_PIECE, postErrorCode } from '@/services/api/posts'
import { toast } from '@/stores/toastStore'
import { useAuthStore } from '@/stores/authStore'
import { Button } from '@/components/ui/button'
import { LineDiff } from '@/components/ui/line-diff'
import type { Post } from '@/types/posts'

/** Where the notice is: behind, just carried over, or carried and undone. */
type Phase = 'behind' | 'carried' | 'undone'

/**
 * Above an adaptation whose original changed since it was made (CON-639):
 * carry the change over — the assistant rewrites what changed, and it lands
 * as an unsaved edit like typing, with Undo — see what changed, or keep it as
 * it is. A scheduled adaptation is locked, so it can only look. Never on a
 * published post: the server says it is never behind.
 *
 * The notice keeps its own phase: once carried over it stays to offer Undo,
 * though the save that takes the text marks the post in step.
 */
export function BehindOriginalNotice({
  post,
  campaignId,
  changeDoc,
  saveNow,
  catchUpOnNextSave,
  catchUpQueued,
  onBusy,
}: {
  post: Post
  campaignId: string
  changeDoc: (fn: (p: Post) => void) => void
  saveNow: () => Promise<boolean>
  catchUpOnNextSave: (versionId: string | null) => void
  /** Whether the carried text's catch-up is still waiting for its save. */
  catchUpQueued: () => boolean
  /**
   * A carry-over is out: the editor holds still, or the proposal would land
   * over words typed while it was being written.
   */
  onBusy?: (busy: boolean) => void
}) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const catalog = usePlatformCatalog()
  const diffId = useId()
  const scope = { campaignId, piece: post.piece, openPostId: post.id }
  const carry = useCarryOver(post.id)
  const keep = useKeepAsIs(scope, post.id)
  const [phase, setPhase] = useState<Phase>('behind')
  const [gone, setGone] = useState(false)
  const [showing, setShowing] = useState(false)
  // What carrying over replaced, for Undo.
  const [before, setBefore] = useState<{
    content: string
    adaptedFrom: string | null
  } | null>(null)
  const locked = isSubmitted(post.status)
  // Loaded as soon as the post is behind and open to carrying over: the
  // notice's sentence says what changed (CON-674). Show what changed reads the
  // same query; a scheduled post's notice loads it only when asked.
  const diff = useOriginalDiff(
    post.id,
    showing || (phase === 'behind' && !!post.behind_original && !locked),
  )
  const meId = useAuthStore((st) => st.user?.id)

  // A proposal that answers after the author left this post lands nowhere:
  // the editor's handles are already another post's.
  // Set again on every setup: StrictMode runs cleanup and setup once more on
  // mount, and a flag only ever cleared would drop every proposal.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const busy = carry.isPending
  useEffect(() => {
    onBusy?.(busy)
  }, [busy, onBusy])
  useEffect(() => () => onBusy?.(false), [onBusy])

  if (gone) return null
  if (phase === 'behind' && !post.behind_original) return null

  const refresh = () =>
    void refreshAdaptations(qc, {
      campaignId,
      memberIds: [post.id],
      openPostId: post.id,
    })

  const original = post.piece?.members.find(
    (m) => m.post_id === post.piece?.original_post_id,
  )
  const platform = original
    ? (catalog.resolve(original.platform_id)?.name ?? '')
    : ''
  const changed = post.original_changed_at
    ? formatDate(
        post.original_changed_at,
        { day: 'numeric', month: 'short' },
        i18n.language,
      )
    : null

  const carryOver = async () => {
    // What the author typed goes first, or the proposal would be built on —
    // and land over — words the server never had.
    if (!(await saveNow())) return
    let proposal
    try {
      proposal = await carry.mutateAsync()
    } catch (err) {
      if (!alive.current) return
      const code = postErrorCode(err)
      if (code === 'usage_limit_exceeded')
        toast.error(t('posts.adaptations.errors.limitCarry'))
      else if (code === 'published') {
        toast.error(t('posts.adaptations.behind.wentOut'))
        setGone(true)
      } else if (code === NOT_BEHIND || code === NOT_IN_PIECE) setGone(true)
      else if (code !== 'scheduled')
        toast.error(t('posts.adaptations.errors.carry'))
      refresh()
      return
    }
    if (!alive.current) return
    let held = ''
    changeDoc((d) => {
      held = d.content
      d.content = proposal.content
    })
    setBefore({
      content: held,
      adaptedFrom: post.adapted_from_version_id ?? null,
    })
    catchUpOnNextSave(proposal.to_version_id)
    setPhase('carried')
  }

  const undo = () => {
    if (!before) return
    changeDoc((d) => {
      d.content = before.content
    })
    // Not sent yet, the catch-up is simply dropped. Sent — saved, or a save
    // still out that may yet mark the post in step — the save that puts the
    // old words back says it is behind again.
    catchUpOnNextSave(catchUpQueued() ? null : before.adaptedFrom)
    setPhase('undone')
  }

  const keepAsIs = () =>
    keep.mutate(undefined, {
      onSuccess: () => setGone(true),
      onError: (err) => {
        const code = postErrorCode(err)
        if (
          code === NOT_BEHIND ||
          code === 'published' ||
          code === NOT_IN_PIECE
        )
          setGone(true)
      },
    })

  // One label either way: whether the diff is open is its `aria-expanded`,
  // and its pressed look (CON-674).
  const showChanges = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-expanded={showing}
      aria-controls={diffId}
      className={cn(showing && 'bg-secondary')}
      onClick={() => setShowing((v) => !v)}
    >
      {t('posts.adaptations.behind.show')}
    </Button>
  )

  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-md border border-border bg-primary px-5 py-4"
    >
      {phase === 'carried' ? (
        <div className="flex flex-wrap items-center gap-3">
          <ArrowsClockwiseIcon
            aria-hidden
            className="size-5 shrink-0 text-positive"
          />
          <p className="text-sm text-foreground">
            {t('posts.adaptations.behind.carried')}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={undo}>
            {t('posts.adaptations.behind.undo')}
          </Button>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <ArrowsClockwiseIcon
            aria-hidden
            className="mt-0.5 size-5 shrink-0 text-warning"
          />
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              {/* A scheduled one says the original changed once, in its
                  heading, and what to do under it (CON-674). */}
              <p className="text-sm font-medium text-foreground">
                {locked
                  ? t('posts.adaptations.behind.scheduledTitle')
                  : t('posts.adaptations.behind.title')}
              </p>
              <p className="text-sm text-foreground">
                {locked
                  ? t('posts.adaptations.behind.scheduledBody')
                  : changed
                    ? behindBody(t, {
                        // A failed refetch keeps the last answer; it is
                        // not said as current.
                        diff: diff.isError ? undefined : diff.data,
                        meId,
                        platform,
                        date: changed,
                        self: thisPost(
                          t,
                          catalog.resolve(post.platform_id)?.name ?? '',
                          post.platform_post_type,
                        ),
                      })
                    : null}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!locked && (
                <Button
                  type="button"
                  variant="defaultInverted"
                  size="sm"
                  onClick={() => void carryOver()}
                  loading={carry.isPending}
                  disabled={keep.isPending}
                >
                  {carry.isPending
                    ? t('posts.adaptations.behind.carrying')
                    : t('posts.adaptations.behind.carry')}
                </Button>
              )}
              {showChanges}
              {!locked && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={keepAsIs}
                  loading={keep.isPending}
                  disabled={carry.isPending}
                >
                  {t('posts.adaptations.behind.keep')}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      {showing && (
        <div id={diffId} className="flex flex-col gap-1">
          <p className="text-xs font-medium text-tertiary-foreground">
            {t('posts.adaptations.behind.diffTitle')}
          </p>
          {diff.isError ? (
            <div className="flex items-center gap-3">
              <p className="text-sm text-foreground">
                {t('posts.adaptations.behind.diffFailed')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void diff.refetch()}
              >
                {t('posts.adaptations.behind.retry')}
              </Button>
            </div>
          ) : diff.data ? (
            <LineDiff runs={diff.data.changes} />
          ) : null}
        </div>
      )}
    </div>
  )
}
