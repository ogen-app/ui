import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useQueryClient } from '@tanstack/react-query'
import { PlatformMark } from '@/components/campaigns/calendar/marks'
import { platformName } from '@/components/analytics/format'
import { UpgradeDialog } from '@/components/entitlements/UpgradeDialog'
import {
  useUpgradeGate,
  type UpgradeGate,
} from '@/components/entitlements/useUpgradeGate'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { LineDiff } from '@/components/ui/line-diff'
import { ENTITLEMENTS_KEY, useWorkspacePlan } from '@/hooks/useEntitlements'
import { usePlatformCatalog, type PlatformCatalog } from '@/hooks/usePlatforms'
import {
  counted,
  dayFirst,
  formatDate,
  formatList,
  formatNumber,
} from '@/lib/intl'
import { connectedAccounts, getPostTypeLabel } from '@/lib/platformDictionary'
import type {
  CardAdaptation,
  CardCarry,
  CardSkip,
  PlanRefusal,
  ProposalDetails,
  ThreadSubject,
} from '@/types/assistant'
import type { Entitlement, EntitlementKey } from '@/types/entitlements'
import { useMessageMembers } from './useMessageMembers'
import { ADAPT, why } from '@/lib/adaptationOffers'

/**
 * A platform as the offer names it: with its account where the workspace has
 * more than one there ("Marta Kovalenko's LinkedIn"), alone otherwise — "X",
 * not the catalogue's "X (Twitter)".
 */
function targetName(
  t: TFunction,
  catalog: PlatformCatalog,
  platformId: string | undefined,
  socialAccountId: string | undefined,
  accountName?: string,
): string {
  const platform = platformId ? catalog.resolve(platformId) : undefined
  const name = platformName(platform, t('posts.noPlatform'))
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
  // Who it goes out as: the account's picture, badged with its platform.
  const account = adaptation.socialAccountId
    ? catalog.account(adaptation.socialAccountId)
    : undefined
  return (
    <li className="flex items-start gap-2.5 border-t border-border py-2.5">
      <AccountAvatar
        src={account?.avatar_url}
        name={account?.display_name || account?.username || name}
        platform={info}
        size="sm"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 text-sm text-foreground">{what}</span>
          <span className="shrink-0 text-xs text-secondary-foreground">
            {adaptation.scheduledAt
              ? formatOfferTime(adaptation.scheduledAt)
              : t('assistant.adaptations.adapt.unscheduled')}
          </span>
        </div>
        {/* The facts under the headline line are muted (8.1-A): the first
            line a quote on one line, then what it needs. */}
        {adaptation.preview && (
          <q className="truncate text-xs text-secondary-foreground">
            {adaptation.preview}
          </q>
        )}
        {note && (
          <span className="text-xs text-secondary-foreground">{note}</span>
        )}
      </div>
    </li>
  )
}

/**
 * "Wed 16 Dec, 10:00": weekday, day, short month and a 24-hour time, the day
 * first in English as the mockups write it (`dayFirst`).
 */
function formatOfferTime(at: string, locale?: string): string | null {
  return formatDate(
    at,
    {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    },
    dayFirst(locale),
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
  // One bracket each, its reason; a code with no words names the target
  // alone. Joined with commas, as the mockup writes it.
  const items = kept.map((skip) => {
    const target = targetName(t, catalog, skip.platformId, skip.socialAccountId)
    const reason = why(t, skip.code)
    return reason
      ? t('assistant.adaptations.adapt.skippedItem', { target, why: reason })
      : target
  })
  return (
    <p className="border-t border-border pt-2.5 text-xs text-secondary-foreground">
      {t('assistant.adaptations.adapt.skipped', {
        list: formatList(items, 'unit'),
      })}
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
          n: formatNumber(carry.changedPosts[0]),
          total: formatNumber(carry.threadPosts),
        })
      : carry.threadPosts > 1 && carry.changedPosts.length > 1
        ? t('assistant.adaptations.carry.wherePosts', {
            platform: name,
            ...counted(carry.changedPosts.length),
            total: formatNumber(carry.threadPosts),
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
      <LineDiff runs={carry.lines} banded />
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
    // A code with no words (`edited`, a failure) names the post alone.
    const code: CarryKeptCode = CARRY_KEPT.has(skip.code)
      ? (skip.code as CarryKeptCode)
      : 'other'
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

const CARRY_SKIPS = ['published', 'scheduled', 'not_behind', 'removed'] as const
type CarryKeptCode = (typeof CARRY_SKIPS)[number] | 'other'
const CARRY_KEPT = new Set<string>(CARRY_SKIPS)

/**
 * The offer's second button beside its confirm, outlined (8.1-A, 8.1-C):
 * "Change platforms" puts "Adapt this to …" in the composer, unsent, and
 * leaves the offer open until the next turn supersedes it; "Review each"
 * opens the first adaptation on its post screen, where the
 * behind-the-original notice takes it from there. There is no Dismiss.
 */
export function AdaptationsActions({
  card,
  subject,
  disabled,
  describedBy,
  onPrefill,
}: {
  card: ProposalDetails
  subject: ThreadSubject | undefined
  disabled: boolean
  /** The plan-limit sentence under the buttons, when there is one. */
  describedBy?: string
  onPrefill: (text: string) => void
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  if (card.action === ADAPT) {
    const names = [
      ...new Set(
        card.rows.flatMap((r) =>
          r.adaptation
            ? [platformName(catalog.resolve(r.adaptation.platformId), '')]
            : [],
        ),
      ),
    ].filter(Boolean)
    return (
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-describedby={describedBy}
        onClick={() =>
          onPrefill(
            t('assistant.adaptations.adapt.changePrefill', {
              platforms: formatList(names),
            }),
          )
        }
      >
        {t('assistant.adaptations.adapt.change')}
      </Button>
    )
  }
  const first = card.rows.find((r) => r.carry)?.carry
  if (!first || subject?.kind !== 'post') return null
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      disabled={disabled}
      aria-describedby={describedBy}
    >
      <Link
        to="/campaigns/$campaignId/posts/$postId"
        params={{ campaignId: subject.campaignId, postId: first.postId }}
        aria-disabled={disabled || undefined}
      >
        {t('assistant.adaptations.carry.review')}
      </Link>
    </Button>
  )
}

/**
 * The plan's limit refused the confirm (402 `entitlement_exceeded`, CON-670):
 * the sentence under the buttons, which they are described by — counted for
 * an adapt offer's drafts, general for anything else — and the upgrade
 * dialog for the refused feature, open at once. The server's refusal is the
 * reason, not the plan as the client reads it: three drafts at 49 of 50
 * posts are refused while one more post is still allowed. Once the plan,
 * read again after the refusal, can cover what was refused — an upgrade in
 * another tab — the prompt and the sentence go: confirming again will run.
 */
export function PlanLimitNotice({
  id,
  refusal,
  drafts,
}: {
  id: string
  refusal: PlanRefusal
  /** The drafts an adapt offer would have made; absent for any other. */
  drafts?: number
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const base = useUpgradeGate(refusal.feature as EntitlementKey)
  const [selling, setSelling] = useState(true)
  // The plan as it stands now, for the dialog's figures once it answers.
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: ENTITLEMENTS_KEY })
  }, [qc])
  // Only a plan read since the refusal can overrule it: the one cached may
  // say 40 of 50 while the server, refusing, counted 49.
  const [refusedAt] = useState(() => Date.now())
  const { dataUpdatedAt } = useWorkspacePlan()
  const covered =
    dataUpdatedAt > refusedAt && covers(base.entitlement, drafts ?? 1)
  if (covered && selling) setSelling(false)
  const gate: UpgradeGate = {
    ...base,
    denied: true,
    selling,
    entitlement:
      base.entitlement.state === 'denied'
        ? base.entitlement
        : {
            state: 'denied',
            reason: 'limit',
            usage: {
              limit: refusal.limit ?? null,
              used: refusal.current ?? null,
              reset: null,
              resetsAt: null,
            },
          },
    intent: () => () => {
      setSelling(true)
      return false
    },
    dismiss: () => setSelling(false),
  }
  if (covered) return null
  return (
    <>
      <p id={id} className="text-xs text-secondary-foreground">
        {drafts
          ? t('assistant.adaptations.limit.creating', counted(drafts))
          : t('assistant.adaptations.limit.general')}
      </p>
      <UpgradeDialog gate={gate} />
    </>
  )
}

/**
 * Whether the plan as read allows `needed` more: not metered, unlimited, or
 * counted with that much room. A plan that can't say (pending, not counted
 * yet) covers nothing — the server's refusal stands.
 */
function covers(entitlement: Entitlement, needed: number): boolean {
  if (entitlement.state !== 'allowed') return false
  const { usage } = entitlement
  if (!usage || usage.limit === null) return true
  return usage.used !== null && usage.limit - usage.used >= needed
}
