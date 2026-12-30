import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { TextSelect } from '@/components/ui/text-select'
import { usePinterestBoards } from '@/hooks/usePinterest'
import { connectedAccounts, type PlatformView } from '@/lib/platformDictionary'
import { campaignDefaultBoard, isPinShape } from '@/lib/pinterest'
import { accountLabel } from '@/lib/publishingAccount'
import { charCount } from '@/lib/socialText'
import { formatNumber } from '@/lib/intl'
import { cn } from '@/lib'
import {
  attachmentKind,
  type PostAttachmentWithValidation,
} from '@/types/attachments'
import type { Campaign } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import {
  SettingList,
  SettingRow as Row,
} from '@/components/posts/quickBar/parts'

/**
 * Duplicate to Pinterest (CON-591 board 5 A): the copy as a pin, said before
 * it is made — which account it goes out from, what happens to the picture,
 * and what the server's clone changes on the way: the title kept (cut to the
 * pin's limit at a word), the link carried over or taken from the campaign,
 * and the board it will go to. The crop itself is offered on the new pin.
 */
export function DuplicateToPinterestDialog({
  source,
  sourcePlatform,
  attachments,
  view,
  campaign,
  running,
  onRun,
  onClose,
  adapt = false,
  initialAccountId,
}: {
  source: Post
  /** The source's network, for the line naming it. */
  sourcePlatform: string
  attachments: PostAttachmentWithValidation[]
  /** Pinterest's row. */
  view: PlatformView
  campaign: Campaign | null | undefined
  running: boolean
  onRun: (accountId: string, postType: string) => void
  onClose: () => void
  /** Opened from Adapt (CON-639): the pin becomes an adaptation. */
  adapt?: boolean
  /** The account Adapt's row named, when it named one. */
  initialAccountId?: string
}) {
  const { t } = useTranslation()
  const accounts = connectedAccounts(view)
  const [accountId, setAccountId] = useState(
    initialAccountId ?? accounts[0]?.id ?? '',
  )
  const account = accounts.find((a) => a.id === accountId) ?? null
  const boards = usePinterestBoards(accountId || undefined).data?.boards

  const picture = attachments.find((a) => {
    const kind = attachmentKind(a.mime_type)
    return kind === 'image' || kind === 'video'
  })
  const video = picture && attachmentKind(picture.mime_type) === 'video'
  const postType = video ? 'video' : 'image-post'

  const maxTitle = view.platform.text_constraints?.max_title_chars || 0
  const title = source.title.trim()
  const titleCut = maxTitle > 0 && charCount(title) > maxTitle
  const ownLink = source.cta_url?.trim() ?? ''
  const campaignLink =
    campaign?.target_platforms.find((tp) => tp.id === view.platform.id)?.options
      ?.default_link ?? ''
  const campaignBoardId = accountId
    ? campaignDefaultBoard(campaign, view.platform.id, accountId)
    : undefined
  const campaignBoard = boards?.find((b) => b.id === campaignBoardId)
  const accountDefault = boards?.find((b) => b.isDefault)
  const handle = account?.username ?? ''
  const shaped =
    picture && !video ? isPinShape(picture.width, picture.height) : true

  const changes: { ok: boolean; text: string }[] = [
    {
      ok: true,
      text: titleCut
        ? t('pinterest.duplicate.changeTitle', { max: formatNumber(maxTitle) })
        : t('pinterest.duplicate.changeTitleKept', { title }),
    },
    ownLink
      ? {
          ok: true,
          text: t('pinterest.duplicate.changeLink', { url: ownLink }),
        }
      : campaignLink
        ? {
            ok: true,
            text: t('pinterest.duplicate.changeLinkCampaign', {
              url: campaignLink,
            }),
          }
        : { ok: false, text: t('pinterest.duplicate.changeLinkNone') },
    ...(picture && !video && !shaped
      ? [
          {
            ok: false,
            text: t('pinterest.duplicate.changeImage', {
              width: picture.width,
              height: picture.height,
            }),
          },
        ]
      : []),
    campaignBoard
      ? {
          ok: true,
          text: t('pinterest.duplicate.changeBoardCampaign', {
            board: campaignBoard.name,
            handle,
          }),
        }
      : accountDefault
        ? {
            ok: true,
            text: t('pinterest.duplicate.changeBoardAccount', {
              board: accountDefault.name,
            }),
          }
        : { ok: false, text: t('pinterest.duplicate.changeBoardNone') },
  ]

  return (
    <ModalContainer
      isOpen
      onClose={onClose}
      title={t(
        adapt
          ? 'posts.adaptations.adapt.toPinterest'
          : 'pinterest.duplicate.title',
      )}
      size="default"
    >
      <div className="flex flex-col gap-5 text-sm">
        <div className="flex flex-col gap-0.5 bg-secondary px-4 py-3">
          <span className="truncate font-medium">
            {title || t('posts.editor.untitled')}
          </span>
          <span className="truncate text-xs text-tertiary-foreground">
            {t('pinterest.duplicate.source', {
              platform: sourcePlatform,
              media: picture
                ? `${picture.width} × ${picture.height}`
                : t('pinterest.duplicate.imageNone'),
            })}
          </span>
        </div>

        {accounts.length === 0 ? (
          <p>{t('pinterest.duplicate.noAccount')}</p>
        ) : (
          <SettingList>
            <Row label={t('pinterest.duplicate.account')}>
              {account && (
                <AccountAvatar
                  src={account.avatar_url}
                  name={accountLabel(account)}
                  size="xs"
                />
              )}
              {accounts.length > 1 ? (
                <TextSelect
                  variant="inline"
                  size="sm"
                  value={accountId}
                  onValueChange={setAccountId}
                  elements={accounts.map((a) => ({
                    id: a.id,
                    displayValue: accountLabel(a),
                  }))}
                  ariaLabel={t('pinterest.duplicate.account')}
                />
              ) : (
                <span className="truncate">
                  {account ? accountLabel(account) : ''}
                </span>
              )}
            </Row>
            <Row label={t('pinterest.duplicate.image')}>
              <span className="truncate">
                {!picture
                  ? t('pinterest.duplicate.imageNone')
                  : shaped
                    ? t('pinterest.duplicate.imageOk')
                    : t('pinterest.duplicate.imageCrop')}
              </span>
            </Row>
          </SettingList>
        )}

        {accounts.length > 0 && (
          <div className="flex flex-col gap-2">
            <SmallHeading as="h3">
              {t('pinterest.duplicate.changes')}
            </SmallHeading>
            <ul className="flex flex-col gap-1.5">
              {changes.map((c) => (
                <li key={c.text} className="flex items-start gap-2">
                  {c.ok ? (
                    <CheckCircleIcon
                      weight="fill"
                      className="mt-0.5 size-4 shrink-0 text-positive"
                    />
                  ) : (
                    <WarningCircleIcon
                      weight="fill"
                      className="mt-0.5 size-4 shrink-0 text-warning"
                    />
                  )}
                  <span className={cn('min-w-0 break-words')}>{c.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('pinterest.duplicate.cancel')}
          </Button>
          <Button
            type="button"
            variant="defaultInverted"
            disabled={!accountId || running}
            loading={running}
            onClick={() => onRun(accountId, postType)}
          >
            {t('pinterest.duplicate.submit')}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}
