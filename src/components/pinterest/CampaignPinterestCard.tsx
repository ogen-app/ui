import { useId, useState } from 'react'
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
import { usePinterestBoards, useRefreshBoards } from '@/hooks/usePinterest'
import { usePlatformViews } from '@/hooks/usePlatforms'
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
 * and the link a pin made from a post without one is given — the campaign's
 * Pinterest entry in `target_platforms[].options`.
 *
 * A section of the settings form rather than a writer of its own: a choice
 * here marks the page dirty, and the header's Save writes it with the rest of
 * the campaign in one PUT. A campaign update restates the whole resource, so
 * a card saving on its own was a second writer racing the first; with one,
 * there is nothing to order.
 *
 * Only on a campaign that takes Pinterest.
 */
export function CampaignPinterestCard({
  campaign,
  value,
  onChange,
}: {
  campaign: Campaign
  /** Each platform's options, by platform id, as the form holds them. */
  value: Record<string, CampaignPlatformOptions>
  onChange: (next: Record<string, CampaignPlatformOptions>) => void
}) {
  const { t } = useTranslation()
  const linkId = useId()
  const view = usePlatformViews().find((v) => v.info.zernioId === PINTEREST)
  const entry = view
    ? campaign.target_platforms.find((tp) => tp.id === view.platform.id)
    : undefined
  if (!view || !entry) return null

  const accounts = connectedAccounts(view)
  const options = value[entry.id] ?? {}
  const link = options.default_link ?? ''
  const problem = linkProblem(link)
  const set = (next: CampaignPlatformOptions) =>
    onChange({ ...value, [entry.id]: next })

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
                boardId={options.default_boards?.[a.id] || null}
                onPick={(boardId) =>
                  set({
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
            onChange={(e) => set({ ...options, default_link: e.target.value })}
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
