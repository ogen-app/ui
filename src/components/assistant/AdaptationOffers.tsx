import { Link } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { PlatformMark } from '@/components/campaigns/calendar/marks'
import { LineDiff } from '@/components/ui/line-diff'
import { postKey } from '@/hooks/usePost'
import { usePlatformCatalog, type PlatformCatalog } from '@/hooks/usePlatforms'
import { counted, formatDate, formatList } from '@/lib/intl'
import { connectedAccounts, getPostTypeLabel } from '@/lib/platformDictionary'
import type {
  CardAdaptation,
  CardCarry,
  CardSkip,
  ProposalDetails,
  ThreadSubject,
} from '@/types/assistant'
import type { Post } from '@/types/posts'
import { TEXT_ACTION_CLASS, TextAction } from './blocks'
import { ADAPT, why } from '@/lib/adaptationOffers'

/**
 * A platform as the offer names it: with its account where the workspace has
 * more than one there ("LinkedIn (Marta Kovalenko)"), alone otherwise.
 */
function targetName(
  t: TFunction,
  catalog: PlatformCatalog,
  platformId: string | undefined,
  socialAccountId: string | undefined,
  accountName?: string,
): string {
  const platform = platformId ? catalog.resolve(platformId) : undefined
  const name = platform?.name ?? t('posts.noPlatform')
  const view = platformId ? catalog.view(platformId) : undefined
  const several = view ? connectedAccounts(view).length > 1 : false
  const account =
    accountName ||
    (socialAccountId
      ? catalog.account(socialAccountId)?.display_name ||
        catalog.account(socialAccountId)?.username
      : undefined)
  return several && account
    ? t('assistant.adaptations.platformAccount', { platform: name, account })
    : name
}

/**
 * The post pack's two offers on a post and its adaptations (CON-642), drawn
 * from the facts on their rows — never the server's English row prose:
 *
 * - **adapt** — one row per draft it would create: the platform's mark and
 *   name, the type and its parts, the proposed time, the first line and what
 *   it needs before it can go out; then one "Skipped: …" line for the
 *   accounts it left out and why, and **Create N drafts**.
 * - **carry_over** — one row per adaptation it would rewrite: where in the
 *   post the lines fall, then the lines old and new; then which it left
 *   alone and why, and **Apply to N posts**.
 *
 * A card from an older server, with no facts, falls back to `ProposalCard`'s
 * own rows: the server's prose, which still reads.
 */
export function AdaptationsDetails({
  card,
  subject,
}: {
  card: ProposalDetails
  subject: ThreadSubject | undefined
}) {
  const kept = card.rows.flatMap((r) =>
    r.kind === 'kept' && r.skip ? [r.skip] : [],
  )
  const campaignId = subject?.kind === 'post' ? subject.campaignId : undefined
  return (
    <div className="mt-2 flex flex-col">
      <ul className="flex flex-col">
        {card.rows.map((row, i) =>
          row.adaptation ? (
            <AdaptationRow key={i} adaptation={row.adaptation} />
          ) : row.carry ? (
            <CarryRow key={i} carry={row.carry} campaignId={campaignId} />
          ) : null,
        )}
      </ul>
      {card.action === ADAPT ? (
        <SkippedLine kept={kept} />
      ) : (
        <CarryKept kept={kept} subject={subject} />
      )}
    </div>
  )
}

function AdaptationRow({ adaptation }: { adaptation: CardAdaptation }) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const info = catalog.resolve(adaptation.platformId)
  const name = targetName(
    t,
    catalog,
    adaptation.platformId,
    adaptation.socialAccountId,
    adaptation.accountName,
  )
  const type = adaptation.postType
    ? getPostTypeLabel(info, adaptation.postType)
    : ''
  const parts = partsOf(t, adaptation)
  const what = !type
    ? name
    : parts
      ? t('assistant.adaptations.adapt.rowParts', {
          platform: name,
          type,
          parts,
        })
      : t('assistant.adaptations.adapt.row', { platform: name, type })
  const note = adaptation.note
    ? t(`assistant.adaptations.adapt.note.${adaptation.note}`, {
        defaultValue: '',
      })
    : ''
  return (
    <li className="flex items-start gap-2.5 border-t border-border py-2.5">
      <PlatformMark platformId={adaptation.platformId} className="mt-1" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 text-sm text-foreground">{what}</span>
          <span className="shrink-0 text-xs text-secondary-foreground">
            {adaptation.scheduledAt
              ? formatDate(adaptation.scheduledAt, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : t('assistant.adaptations.adapt.unscheduled')}
          </span>
        </div>
        {adaptation.preview && (
          <q className="line-clamp-2 text-xs text-secondary-foreground">
            {adaptation.preview}
          </q>
        )}
        {note && <span className="text-xs text-warning-ink">{note}</span>}
      </div>
    </li>
  )
}

/** "3 posts" for a thread, "6 slides" for a carousel, nothing for one post. */
function partsOf(t: TFunction, adaptation: CardAdaptation): string | null {
  if (adaptation.parts <= 1) return null
  return adaptation.postType === 'carousel'
    ? t('assistant.adaptations.adapt.slides', counted(adaptation.parts))
    : t('assistant.adaptations.adapt.thread', counted(adaptation.parts))
}

/** "Skipped: Marta's LinkedIn (already adapted), Telegram (needs reconnecting)." */
function SkippedLine({ kept }: { kept: CardSkip[] }) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  if (kept.length === 0) return null
  const items = kept.map((skip) =>
    t('assistant.adaptations.adapt.skippedItem', {
      target: targetName(t, catalog, skip.platformId, skip.socialAccountId),
      why: why(t, skip.code),
    }),
  )
  return (
    <p className="border-t border-border pt-2.5 text-xs text-secondary-foreground">
      {t('assistant.adaptations.adapt.skipped', { list: formatList(items) })}
    </p>
  )
}

function CarryRow({
  carry,
  campaignId,
}: {
  carry: CardCarry
  campaignId: string | undefined
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const name = targetName(
    t,
    catalog,
    carry.platformId,
    carry.socialAccountId,
    carry.accountName,
  )
  const where =
    carry.threadPosts > 1 && carry.changedPosts.length === 1
      ? t('assistant.adaptations.carry.wherePost', {
          platform: name,
          n: carry.changedPosts[0],
          total: carry.threadPosts,
        })
      : carry.threadPosts > 1 && carry.changedPosts.length > 1
        ? t('assistant.adaptations.carry.wherePosts', {
            platform: name,
            count: carry.changedPosts.length,
            total: carry.threadPosts,
          })
        : name
  return (
    <li className="flex flex-col border-t border-border pt-2.5">
      <span className="flex items-center gap-2 text-sm text-foreground">
        <PlatformMark platformId={carry.platformId} />
        {campaignId ? (
          <Link
            to="/campaigns/$campaignId/posts/$postId"
            params={{ campaignId, postId: carry.postId }}
            className="hover:underline"
          >
            {where}
          </Link>
        ) : (
          where
        )}
      </span>
      <LineDiff runs={carry.lines} />
    </li>
  )
}

/** The carry-over's footnote, then what it left alone, a line per reason. */
function CarryKept({
  kept,
  subject,
}: {
  kept: CardSkip[]
  subject: ThreadSubject | undefined
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const members = useMessageMembers(subject)
  const byCode = new Map<CarryKeptCode, string[]>()
  for (const skip of kept) {
    // A failed post's row names only the post: its platform is the
    // message's, read off the open post.
    const member = skip.postId ? members.get(skip.postId) : undefined
    const name = targetName(
      t,
      catalog,
      skip.platformId ?? member?.platform_id,
      skip.socialAccountId ?? member?.social_account_id,
    )
    const code = (
      CARRY_KEPT.has(skip.code) ? skip.code : 'failed'
    ) as CarryKeptCode
    byCode.set(code, [...(byCode.get(code) ?? []), name])
  }
  return (
    <div className="flex flex-col gap-1 border-t border-border pt-2.5 text-xs text-secondary-foreground">
      <p>{t('assistant.adaptations.carry.footnote')}</p>
      {[...byCode].map(([code, names]) => (
        <p key={code}>
          {t(`assistant.adaptations.carry.kept.${code}`, {
            ...counted(names.length),
            list: formatList(names),
          })}
        </p>
      ))}
    </div>
  )
}

const CARRY_SKIPS = [
  'published',
  'scheduled',
  'not_behind',
  'removed',
  'edited',
] as const
type CarryKeptCode = (typeof CARRY_SKIPS)[number] | 'failed'
const CARRY_KEPT = new Set<string>(CARRY_SKIPS)

/** The open post's message, by post, from the editor's copy. */
function useMessageMembers(subject: ThreadSubject | undefined) {
  const qc = useQueryClient()
  const post =
    subject?.kind === 'post'
      ? qc.getQueryData<Post>(postKey(subject.postId))
      : undefined
  return new Map((post?.piece?.members ?? []).map((m) => [m.post_id, m]))
}

/**
 * The offer's text actions beside its confirm: "Change platforms" puts
 * "Adapt this to …" in the composer, unsent, and leaves the offer open until
 * the next turn supersedes it; "Review each" opens the first adaptation on
 * its post screen, where the behind-the-original notice takes it from there.
 */
export function AdaptationsActions({
  card,
  subject,
  disabled,
  onPrefill,
}: {
  card: ProposalDetails
  subject: ThreadSubject | undefined
  disabled: boolean
  onPrefill: (text: string) => void
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  if (card.action === ADAPT) {
    const names = [
      ...new Set(
        card.rows.flatMap((r) =>
          r.adaptation
            ? [catalog.resolve(r.adaptation.platformId)?.name ?? '']
            : [],
        ),
      ),
    ].filter(Boolean)
    return (
      <TextAction
        disabled={disabled}
        onClick={() =>
          onPrefill(
            t('assistant.adaptations.adapt.changePrefill', {
              platforms: formatList(names),
            }),
          )
        }
      >
        {t('assistant.adaptations.adapt.change')}
      </TextAction>
    )
  }
  const first = card.rows.find((r) => r.carry)?.carry
  if (!first || subject?.kind !== 'post') return null
  return (
    <Link
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId: subject.campaignId, postId: first.postId }}
      className={TEXT_ACTION_CLASS}
      aria-disabled={disabled || undefined}
    >
      {t('assistant.adaptations.carry.review')}
    </Link>
  )
}
