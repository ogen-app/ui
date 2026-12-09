import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CaretDownIcon, SquaresFourIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { useCampaign } from '@/hooks/useCampaigns'
import { usePinterestBoards, useRefreshBoards } from '@/hooks/usePinterest'
import { resolvePinBoard, setPinBoard } from '@/lib/pinterest'
import type { PublisherAccount } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import {
  Mark,
  Marked,
  SettingRow as Row,
  WarningHint,
} from '@/components/posts/quickBar/parts'
import { BoardMark, BoardPicker } from './BoardPicker'

/**
 * A pin's Board row, under Account in the Overview (CON-591 board 2 and 3 C):
 * the board it goes to, said with where that comes from when the post doesn't
 * name one — the campaign's default for the account, or the account's — and
 * the picker that changes it.
 *
 * A board the post or the campaign names that the account no longer has is
 * board 3 D's state: said in place, with a way to pick another and a way back
 * to the account's default. The server holds such a pin (`board_missing`)
 * rather than letting Pinterest choose, so this is the place to see why.
 */
export function PinBoardRow({
  doc,
  account,
  changeDoc,
  readOnly,
  open: openProp,
  onOpenChange,
}: {
  doc: Post
  /** The account the pin publishes as, once one is resolved. */
  account: PublisherAccount | null
  changeDoc: (fn: (p: Post) => void) => void
  readOnly: boolean
  /** Opened from outside — the gone-board notices' "Pick a board". */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const campaign = useCampaign(doc.campaign_id).data
  const boards = usePinterestBoards(account?.id)
  const refresh = useRefreshBoards(account?.id)
  const [ownOpen, setOwnOpen] = useState(false)
  const open = openProp ?? ownOpen
  const setOpen = (next: boolean) => {
    if (next) refresh()
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const resolved = resolvePinBoard(
    doc,
    campaign,
    doc.platform_id,
    account?.id,
    boards.data?.boards,
  )
  const handle = account?.username || undefined

  if (!account) {
    return (
      <Row label={t('pinterest.board.label')}>
        <Marked mark={<SquaresFourIcon />} className="text-tertiary-foreground">
          {t('pinterest.board.pickAccount')}
        </Marked>
      </Row>
    )
  }

  const value = resolved.missing ? (
    <>
      <WarningHint text={t('pinterest.board.goneBody')} />
      <span className="truncate text-warning-ink">
        {resolved.name
          ? t('pinterest.board.gone', { name: resolved.name })
          : t('pinterest.board.goneUnnamed')}
      </span>
    </>
  ) : resolved.id ? (
    <>
      <Mark>
        <BoardMark name={resolved.name} className="size-4" />
      </Mark>
      <span className="truncate">{resolved.name || resolved.id}</span>
    </>
  ) : (
    <>
      <WarningHint text={t('pinterest.board.noneHint')} />
      <span className="truncate">{t('pinterest.board.none')}</span>
    </>
  )

  const note = resolved.missing ? (
    <span className="flex flex-col items-start gap-2 text-foreground">
      <span className="text-tertiary-foreground">
        {t('pinterest.board.goneBody')}
      </span>
      {!readOnly && (
        <span className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="defaultInverted"
            onClick={() => setOpen(true)}
          >
            {t('pinterest.board.pick')}
          </Button>
          {resolved.accountDefault && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const fallback = resolved.accountDefault
                changeDoc((d) => setPinBoard(d, fallback))
              }}
            >
              {t('pinterest.board.useDefault', {
                board: resolved.accountDefault.name,
              })}
            </Button>
          )}
        </span>
      )}
    </span>
  ) : resolved.source === 'account' ? (
    t('pinterest.board.accountDefault')
  ) : resolved.source === 'campaign' ? (
    t('pinterest.board.campaignDefault')
  ) : undefined

  if (readOnly) {
    return (
      <Row label={t('pinterest.board.label')} note={note}>
        {value}
      </Row>
    )
  }

  return (
    <Row label={t('pinterest.board.label')} note={note}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="excluded"
            aria-label={t('pinterest.board.change')}
            className="min-w-0 shrink gap-1.5 text-sm font-normal text-primary-foreground"
          >
            {value}
            <CaretDownIcon className="size-3 text-tertiary-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <BoardPicker
            accountId={account.id}
            handle={handle}
            selectedId={resolved.missing ? null : resolved.id}
            onPick={(board) => {
              setOpen(false)
              changeDoc((d) => setPinBoard(d, board))
            }}
          />
        </PopoverContent>
      </Popover>
    </Row>
  )
}
