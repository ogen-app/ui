import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { cn, formatTitle } from '@/lib'
import { capitalize, counted } from '@/lib/intl'
import { comparePostOrder } from '@/lib/postOrder'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { useLinkPosts, usePieceSuggestions } from '@/hooks/useAdaptations'
import { useCampaign } from '@/hooks/useCampaigns'
import { useCampaignPosts } from '@/hooks/usePosts'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { ApiError } from '@/services/api/errors'
import { postErrorCode, type PieceSuggestionReason } from '@/services/api/posts'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ModalContainer } from '@/components/ui/modal'
import { TickBox } from '@/components/ui/tick-box'
import { formatPieceWhen } from '@/components/campaigns/calendar/pieceCopy'
import { STATUS_DOT_COLOR } from '@/components/campaigns/calendar/status'
import type { Post } from '@/types/posts'

/** One request links at most this many (CON-633). */
const MAX_LINK = 20

/** A post the dialog offers, and why it can't be ticked, if it can't. */
type Candidate = {
  post: Post
  reasons: PieceSuggestionReason[]
  /** In another message: an original of its own, or another's adaptation. */
  taken: 'hasOwn' | 'inOther' | null
}

/**
 * "Link a post" (CON-639): a post written separately that carries the same
 * message becomes an adaptation — of this post, or, from an adaptation, of
 * its original. Within the campaign only; the server's suggestions first,
 * with why, then the rest of the campaign. One request links them all, or
 * none, and names the post that stopped it.
 */
export function LinkPostDialog({
  post,
  campaignId,
  onClose,
}: {
  post: Post
  campaignId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const campaign = useCampaign(campaignId).data
  const posts = useCampaignPosts(campaignId).data
  const suggestions = usePieceSuggestions(post.id, true)
  const link = useLinkPosts(
    { campaignId, piece: post.piece, openPostId: post.id },
    post.id,
  )

  const [query, setQuery] = useState('')
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  // A refusal, on the post it names, or for the whole request.
  const [refused, setRefused] = useState<{
    postId?: string
    message: string
  } | null>(null)

  // This post and its message's posts are already linked; nothing to offer.
  const own = useMemo(
    () =>
      new Set([post.id, ...(post.piece?.members.map((m) => m.post_id) ?? [])]),
    [post],
  )
  const takenOf = (p: Post, inOther = false): Candidate['taken'] =>
    p.piece
      ? p.piece.is_original
        ? 'hasOwn'
        : 'inOther'
      : inOther
        ? 'inOther'
        : null

  const suggested: Candidate[] = (suggestions.data ?? [])
    .filter((s) => !own.has(s.post.id))
    .map((s) => ({
      post: s.post,
      reasons: s.reasons,
      taken: takenOf(s.post, s.in_other_piece),
    }))
  const suggestedIds = new Set(suggested.map((c) => c.post.id))
  const others: Candidate[] = (posts ?? [])
    .filter((p) => !own.has(p.id) && !suggestedIds.has(p.id))
    .sort(comparePostOrder)
    .map((p) => ({ post: p, reasons: [], taken: takenOf(p) }))

  const q = query.trim().toLocaleLowerCase()
  const matches = (c: Candidate) =>
    !q ||
    c.post.title.toLocaleLowerCase().includes(q) ||
    openingLine(c.post).toLocaleLowerCase().includes(q)
  const shownSuggested = suggested.filter(matches)
  const shownOthers = others.filter(matches)

  const toggle = (id: string) =>
    setTicked((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const run = () => {
    setRefused(null)
    link.mutate([...ticked], {
      onSuccess: onClose,
      onError: (err) => {
        const code = postErrorCode(err)
        const named =
          err instanceof ApiError
            ? (err.body?.post_id as string | undefined)
            : undefined
        const message =
          code === 'different_campaign'
            ? t('posts.adaptations.link.differentCampaign')
            : code === 'in_another_piece'
              ? t('posts.adaptations.link.inAnother')
              : code === 'post_not_found'
                ? t('posts.adaptations.errors.gone')
                : t('posts.adaptations.errors.link')
        setRefused({ postId: named, message })
      },
    })
  }

  const original = post.piece?.members.find(
    (m) => m.post_id === post.piece?.original_post_id,
  )
  const subtitle =
    post.piece && !post.piece.is_original && original
      ? t('posts.adaptations.link.subtitleAdaptation', {
          platform: catalog.resolve(original.platform_id)?.name ?? '',
        })
      : t('posts.adaptations.link.subtitle')

  const nothing = posts && suggested.length + others.length === 0
  const full = ticked.size >= MAX_LINK
  const row = (c: Candidate) => (
    <CandidateRow
      key={c.post.id}
      candidate={c}
      ticked={ticked.has(c.post.id)}
      disabled={!!c.taken || (full && !ticked.has(c.post.id)) || link.isPending}
      error={refused?.postId === c.post.id ? refused.message : undefined}
      onToggle={() => toggle(c.post.id)}
    />
  )

  return (
    <ModalContainer
      isOpen
      onClose={link.isPending ? () => {} : onClose}
      title={t('posts.adaptations.link.title')}
      closeOnBackdropClick={!link.isPending}
      closeOnEscape={!link.isPending}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-secondary-foreground">{subtitle}</p>
        <label className="relative flex items-center">
          <MagnifyingGlassIcon
            aria-hidden
            className="absolute left-3 size-4 text-tertiary-foreground"
          />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('posts.adaptations.link.search', {
              campaign: campaign?.name ?? '',
            })}
            aria-label={t('posts.adaptations.link.search', {
              campaign: campaign?.name ?? '',
            })}
            className="pl-9"
          />
        </label>

        <div className="flex max-h-96 flex-col gap-4 overflow-y-auto">
          {nothing ? (
            <p className="text-sm text-secondary-foreground">
              {t('posts.adaptations.link.empty')}
            </p>
          ) : q && shownSuggested.length + shownOthers.length === 0 ? (
            <p className="text-sm text-secondary-foreground">
              {t('posts.adaptations.link.noMatch', { query: query.trim() })}
            </p>
          ) : (
            <>
              {/* A failed read of the suggestions just leaves them out. */}
              {shownSuggested.length > 0 && (
                <Group title={t('posts.adaptations.link.suggested')}>
                  {shownSuggested.map(row)}
                </Group>
              )}
              {shownOthers.length > 0 && (
                <Group title={t('posts.adaptations.link.others')}>
                  {shownOthers.map(row)}
                </Group>
              )}
            </>
          )}
        </div>

        {refused && !refused.postId && (
          <p role="alert" className="text-sm text-destructive">
            {refused.message}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={link.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant="defaultInverted"
            onClick={run}
            disabled={ticked.size === 0}
            loading={link.isPending}
          >
            {t('posts.adaptations.link.button', counted(ticked.size))}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/** A post's first line of text, for the search. */
function openingLine(post: Post): string {
  return post.content.trim().split('\n', 1)[0] ?? ''
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <SmallHeading className="border-b border-border pb-2">
        {title}
      </SmallHeading>
      <ul
        role="group"
        aria-label={title}
        className="flex flex-col divide-y divide-border"
      >
        {children}
      </ul>
    </section>
  )
}

function CandidateRow({
  candidate,
  ticked,
  disabled,
  error,
  onToggle,
}: {
  candidate: Candidate
  ticked: boolean
  disabled: boolean
  error?: string
  onToggle: () => void
}) {
  const { t, i18n } = useTranslation()
  const { post, reasons, taken } = candidate
  const info = usePlatformCatalog().resolve(post.platform_id)
  const account = usePublishingAccount(
    post.platform_id,
    post.social_account_id,
    post.social_account,
  )
  const id = `link-${post.id}`
  const why = taken
    ? t(
        taken === 'hasOwn'
          ? 'posts.adaptations.link.hasOwn'
          : 'posts.adaptations.link.inOther',
      )
    : undefined
  const when = post.scheduled_at
    ? formatPieceWhen(post.scheduled_at, i18n.language)
    : t('posts.adaptations.section.noDate')
  return (
    <li className={cn('flex items-start gap-3 py-2.5', taken && 'opacity-60')}>
      <span className="flex h-9 w-3.5 shrink-0 items-center">
        {!taken && (
          <TickBox
            id={id}
            checked={ticked}
            disabled={disabled}
            onCheckedChange={onToggle}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        )}
      </span>
      <AccountAvatar
        src={account.avatarUrl}
        name={account.name ?? info?.name ?? ''}
        platform={info}
        size="sm"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <label htmlFor={id} className="truncate text-sm text-foreground">
          {formatTitle(post.title, t('posts.editor.untitled'))}
        </label>
        {/* The date, a dot in the status's colour, the status (5.1-B). */}
        <span className="flex items-center gap-1.5 text-xs text-tertiary-foreground">
          <span>{when}</span>
          <span
            aria-hidden
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              STATUS_DOT_COLOR[post.status],
            )}
          />
          <span>{postStatusLabel(t, post.status)}</span>
        </span>
        {reasons.length > 0 && !taken && (
          // One phrase, "Same idea · similar opening": lower-case fragments,
          // the first letter raised for the locale.
          <span className="text-xs text-positive">
            {capitalize(
              reasons
                .map((r) => t(`posts.adaptations.link.reason.${r}`))
                .join(' · '),
              i18n.language,
            )}
          </span>
        )}
        {why && <span className="text-xs text-tertiary-foreground">{why}</span>}
        {error && (
          <span
            id={`${id}-error`}
            role="alert"
            className="text-xs text-destructive"
          >
            {error}
          </span>
        )}
      </span>
    </li>
  )
}
