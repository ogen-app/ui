import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { CaretDownIcon, InfoIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import {
  useAccountSettings,
  usePinterestBoards,
  useRefreshBoards,
  useSetDefaultBoard,
  useUpdateAccountSettings,
} from '@/hooks/usePinterest'
import { ZernioError } from '@/types/integrations'
import type { PublisherAccount } from '@/types/campaigns'
import { BoardMark, BoardPicker, CreateBoardForm } from './BoardPicker'

/** What tagging adds to a link, as it reads in the setting. */
const TAG_PARAMS =
  'utm_source=pinterest&utm_medium=social&utm_campaign=<campaign>'

/**
 * A Pinterest account's own settings under its row in Platform Settings
 * (CON-591 board 1 B): the board its pins go to by default, and whether
 * their links are tagged. An account with no boards yet says so, with a way
 * to make the first.
 */
export function PinterestAccountSettings({
  account,
}: {
  account: PublisherAccount
}) {
  const { t } = useTranslation()
  const boards = usePinterestBoards(account.id)
  const refresh = useRefreshBoards(account.id)
  const setDefault = useSetDefaultBoard(account.id)
  const settings = useAccountSettings(account.id)
  const update = useUpdateAccountSettings(account.id)
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const handle = account.username || undefined
  const list = boards.data?.boards
  const current = list?.find((b) => b.isDefault) ?? null
  const reconnect =
    boards.error instanceof ZernioError &&
    boards.error.code === 'reconnect_required'

  return (
    <div className="flex flex-col gap-4 pl-13 text-sm">
      {reconnect ? (
        <p className="text-tertiary-foreground">
          {t('pinterest.settings.reconnect')}
        </p>
      ) : list && list.length === 0 ? (
        <div className="flex items-start gap-2 bg-secondary px-3 py-2.5">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-info" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-medium">{t('pinterest.settings.noBoards')}</p>
            <p>{t('pinterest.settings.noBoardsBody')}</p>
            {creating ? (
              <CreateBoardForm
                accountId={account.id}
                handle={handle}
                onCreated={(board) => {
                  setCreating(false)
                  setDefault.mutate(board.id)
                }}
                onCancel={() => setCreating(false)}
              />
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => setCreating(true)}
              >
                {t('pinterest.boards.create')}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="font-medium">
              {t('pinterest.settings.defaultBoard')}
            </p>
            <p className="text-tertiary-foreground">
              {t('pinterest.settings.defaultBoardBody')}
            </p>
          </div>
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
                disabled={boards.isPending}
                loading={setDefault.isPending}
                aria-label={t('pinterest.settings.defaultBoard')}
              >
                {current && <BoardMark name={current.name} />}
                <span className="max-w-48 truncate">
                  {current?.name ?? t('pinterest.settings.defaultBoardNone')}
                </span>
                <CaretDownIcon className="size-3 text-tertiary-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-0">
              <BoardPicker
                accountId={account.id}
                handle={handle}
                selectedId={current?.id ?? null}
                offerMakeDefault={false}
                onPick={(board) => {
                  setOpen(false)
                  if (board && board.id !== current?.id)
                    setDefault.mutate(board.id)
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="font-medium">{t('pinterest.settings.tagLinks')}</p>
          <p className="break-words text-tertiary-foreground">
            <Trans
              t={t}
              i18nKey="pinterest.settings.tagLinksBody"
              // The parameters ride in the element, not as a value: their
              // angle brackets would otherwise be read as markup.
              components={{
                code: <code className="font-mono text-xs">{TAG_PARAMS}</code>,
              }}
            />
          </p>
        </div>
        <Switch
          className="mt-1"
          checked={settings.tagLinks}
          disabled={update.isPending}
          aria-label={t('pinterest.settings.tagLinks')}
          onCheckedChange={(checked) => update.mutate({ tagLinks: checked })}
        />
      </div>
    </div>
  )
}
