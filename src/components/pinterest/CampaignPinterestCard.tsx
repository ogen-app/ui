import { useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretDownIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { campaignKey, useUpdateCampaign } from '@/hooks/useCampaigns'
import { usePinterestBoards, useRefreshBoards } from '@/hooks/usePinterest'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { campaignToPayload } from '@/lib/campaignPayload'
import { connectedAccounts } from '@/lib/platformDictionary'
import { linkProblem, PINTEREST } from '@/lib/pinterest'
import { accountLabel } from '@/lib/publishingAccount'
import type {
  Campaign,
  CampaignPlatformOptions,
  PublisherAccount,
} from '@/types/campaigns'
import type { PlatformInfo } from '@/lib/platformDictionary'
import { BoardMark, BoardPicker } from './BoardPicker'
import { linkProblemText } from './pinRules'

/**
 * The campaign's Pinterest card (CON-591 board 5 C), on its settings: the
 * board each account's pins from this campaign go to unless a pin picks one,
 * and the link a pin made from a post without one is given. Both are stored
 * in the campaign's Pinterest entry (`target_platforms[].options`), and each
 * change is saved on its own — a pick, a link field left.
 *
 * Only on a campaign that takes Pinterest.
 */
export function CampaignPinterestCard({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation()
  const view = usePlatformViews().find((v) => v.info.zernioId === PINTEREST)
  const entry = view
    ? campaign.target_platforms.find((tp) => tp.id === view.platform.id)
    : undefined
  const qc = useQueryClient()
  const { mutateAsync } = useUpdateCampaign({
    errorTitle: t('pinterest.campaign.failed'),
  })
  const linkId = useId()
  const storedLink = entry?.options?.default_link ?? ''
  const [link, setLink] = useState(storedLink)
  // The stored link arrives after the first render (the platform list loads
  // first), or changes from elsewhere: an untouched field follows it, and
  // one the user is editing keeps their text.
  const [seen, setSeen] = useState(storedLink)
  if (storedLink !== seen) {
    setSeen(storedLink)
    if (link === seen) setLink(storedLink)
  }
  const problem = linkProblem(link)

  // The options as this card last asked for them, ahead of the refetch, and
  // the saves in the order they were made. Each save is built when its turn
  // comes, from the newest campaign the cache holds with these options laid
  // on it, so a board picked while the link was saving can't send the old
  // link back — and the last answer is the last choice.
  const [pendingOptions, setPendingOptions] =
    useState<CampaignPlatformOptions | null>(null)
  const pending = useRef<CampaignPlatformOptions | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  if (!view || !entry) return null
  const accounts = connectedAccounts(view)
  const options = pendingOptions ?? entry.options ?? {}

  const save = (next: CampaignPlatformOptions) => {
    pending.current = next
    setPendingOptions(next)
    const platformId = entry.id
    queue.current = queue.current
      .catch(() => {})
      .then(() => {
        const latest =
          qc.getQueryData<Campaign>(campaignKey(campaign.id)) ?? campaign
        const wanted = pending.current ?? next
        return mutateAsync({
          id: campaign.id,
          payload: campaignToPayload(latest, {
            target_platforms: latest.target_platforms.map((tp) =>
              tp.id === platformId
                ? { ...tp, options: cleanOptions(wanted) }
                : tp,
            ),
          }),
        })
      })
      // Settled either way — refused, the card goes back to what the server
      // holds — unless a newer choice is already on its way.
      .finally(() => {
        if (pending.current !== next) return
        pending.current = null
        setPendingOptions(null)
      })
  }

  return (
    <Card title={t('pinterest.campaign.title')} capped>
      <div className="flex flex-col gap-4 text-sm">
        <p>{t('pinterest.campaign.body')}</p>
        {accounts.length === 0 ? (
          <p className="text-tertiary-foreground">
            {t('pinterest.campaign.noAccounts')}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {accounts.map((a) => (
              <AccountBoardRow
                key={a.id}
                account={a}
                info={view.info}
                boardId={options.default_boards?.[a.id] ?? null}
                onPick={(boardId) =>
                  save({
                    ...options,
                    default_boards: {
                      ...options.default_boards,
                      [a.id]: boardId ?? '',
                    },
                  })
                }
              />
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-1">
          <label htmlFor={linkId} className="font-medium">
            {t('pinterest.campaign.link')}
          </label>
          <span className="text-tertiary-foreground">
            {t('pinterest.campaign.linkBody')}
          </span>
          <Input
            id={linkId}
            type="url"
            inputMode="url"
            value={link}
            placeholder={t('pinterest.campaign.linkPlaceholder')}
            aria-invalid={!!problem}
            onChange={(e) => setLink(e.target.value)}
            onBlur={() => {
              const next = link.trim()
              if (problem || next === (options.default_link ?? '')) return
              save({ ...options, default_link: next })
            }}
          />
          {problem && (
            <p className="text-xs text-warning-ink">
              {linkProblemText(t, problem)}
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}

/** Drops the empty entries a cleared choice leaves, and the block once empty. */
function cleanOptions(
  options: CampaignPlatformOptions,
): CampaignPlatformOptions | undefined {
  const boards = Object.fromEntries(
    Object.entries(options.default_boards ?? {}).filter(([, id]) => !!id),
  )
  const out: CampaignPlatformOptions = {}
  if (Object.keys(boards).length > 0) out.default_boards = boards
  if (options.default_link?.trim())
    out.default_link = options.default_link.trim()
  return Object.keys(out).length > 0 ? out : undefined
}

function AccountBoardRow({
  account,
  info,
  boardId,
  onPick,
}: {
  account: PublisherAccount
  info: PlatformInfo
  boardId: string | null
  onPick: (boardId: string | null) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const boards = usePinterestBoards(account.id).data?.boards
  const refresh = useRefreshBoards(account.id)
  const chosen = boards?.find((b) => b.id === boardId)
  const accountDefault = boards?.find((b) => b.isDefault)
  const gone = !!boardId && !!boards && !chosen
  const label = chosen
    ? chosen.name
    : gone
      ? t('pinterest.board.goneUnnamed')
      : accountDefault
        ? t('pinterest.boards.useAccountDefault', {
            board: accountDefault.name,
          })
        : t('pinterest.boards.useAccountDefaultNone')
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <span className="flex min-w-0 items-center gap-2.5">
        <AccountAvatar
          src={account.avatar_url}
          name={accountLabel(account)}
          platform={info}
          size="sm"
        />
        <span className="truncate">
          {account.username ? `@${account.username}` : accountLabel(account)}
        </span>
      </span>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) refresh()
          setOpen(next)
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t('pinterest.board.change')}
          >
            {chosen && <BoardMark name={chosen.name} />}
            {gone && (
              <WarningCircleIcon
                weight="fill"
                className="size-4 shrink-0 text-warning"
                aria-hidden
              />
            )}
            <span
              className={cn('max-w-56 truncate', gone && 'text-warning-ink')}
            >
              {label}
            </span>
            <CaretDownIcon className="size-3 text-tertiary-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-0">
          <BoardPicker
            accountId={account.id}
            handle={account.username || undefined}
            selectedId={gone ? '' : boardId}
            defaultOption
            offerMakeDefault={false}
            onPick={(board) => {
              setOpen(false)
              onPick(board?.id ?? null)
            }}
          />
        </PopoverContent>
      </Popover>
    </li>
  )
}
