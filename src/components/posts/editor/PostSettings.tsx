import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FlagIcon } from '@phosphor-icons/react'
import { Skeleton } from '@/components/ui/skeleton'
import { TextSelect } from '@/components/ui/text-select'
import { PostBrandSection } from '@/components/brand/PostBrandSection'
import { PostFormatSection } from '@/components/formats/PostFormatSection'
import { useFeatureFlag } from '@/config/featureFlags'
import { useAutoPublishState } from '@/hooks/useAutoPublishAllowlist'
import { useCampaign } from '@/hooks/useCampaigns'
import { useCampaignPostTypes } from '@/hooks/useCampaignPostTypes'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { releasedPostTypes } from '@/lib/platformDictionary'
import { canBeAutomatic, isAutoPostType } from '@/lib/postTypeAuto'
import {
  canEditPublishingAccount,
  isSubmitted,
  type PublishMethod,
} from '@/lib/postStatusMachine'
import { cn } from '@/lib'
import type { Post } from '@/types/posts'
import { AccountSlot } from '../quickBar/AccountSlot'
import { PlatformPicker, PostTypePicker } from '../quickBar/ChannelPickers'
import { PostToSelector, type PostToChoice } from '../quickBar/PostToSelector'
import { PinBoardRow } from '@/components/pinterest/PinBoardRow'
import { PinterestWriting } from '@/components/pinterest/PinEditor'
import { usePinterestBoards } from '@/hooks/usePinterest'
import {
  PINTEREST,
  resolvePinBoard,
  setPinBoard,
  setPinOption,
} from '@/lib/pinterest'
import { useConnectPlatform } from '@/components/workspace-settings/connectPlatform'
import { PublishMethodPicker } from '../quickBar/PublishMethodPicker'
import { SchedulingDetails } from '../quickBar/SchedulingLine'
import { Mark, SettingList, SettingRow as Row } from '../quickBar/parts'
import { awaiting } from '@/lib/fetched'
import { isGroupChat, TELEGRAM } from '@/lib/telegramText'
import { TelegramConnectDialog } from '@/components/workspace-settings/TelegramConnectDialog'
import { chatName } from '@/lib/telegramPost'
import { clearTopic } from '@/lib/telegramPost'
import {
  GroupSenderNote,
  TelegramOptions,
  TelegramWriting,
  TopicRow,
} from './TelegramSettings'

type Props = {
  doc: Post
  changeDoc: (fn: (p: Post) => void) => void
  cancelling: boolean
  /**
   * When a blocked status action was last pressed (ms), or 0. Each press
   * flashes the tab — see the outline/shake below — because the fields that
   * block the transition all live in here.
   */
  attention?: number
  publishMethod: PublishMethod
  onPublishMethodChange: (method: PublishMethod) => void
  /**
   * Opens the "where did you publish it?" dialog. The only way back into
   * verification once a post is `published`: that status is terminal, so the
   * header has no button to offer (CON-149).
   */
  onAddPostLink: () => void
  /**
   * The format an automatic post would publish as right now, resolved by the
   * route's one `usePostMedia`. Read only while the post carries no slug of its
   * own — the tab shows it beside *Auto* so the decision is visible without
   * opening the menu.
   */
  resolvedPostType?: string
  /** A pin's board picker, opened from outside (a gone-board notice). */
  boardPickerOpen?: boolean
  onBoardPickerOpenChange?: (open: boolean) => void
}

const NO_PHASE = '__none__'

/** How long the attention flash runs. Matches the `attention-flash` keyframes. */
const ATTENTION_MS = 1500
/** How old a press can be and still flash a tab that has only just opened. */
const FRESH_MS = 500

/**
 * Where the post goes, when, and how — the fields that decide whether it can
 * be published at all. The top of the Overview tab, which is why that tab
 * carries a mark while any of them blocks publishing (`PostSideColumn`), and
 * why a blocked press flashes this list.
 *
 * One labelled row per decision, every one of them editable in place and
 * autosaving through `changeDoc`. Each value starts with a 16px mark — the
 * platform's logo, the account's picture, an icon, or the warning standing in
 * for a value that is missing — so every row's text starts at the same x. The
 * pickers only offer what the campaign allows, plus a deselect option.
 *
 * Each control's own behaviour lives in `quickBar/`, which is what this list
 * was before it was a tab — a two-line bar above the post.
 */
export function PublishingSettings({
  doc,
  changeDoc,
  cancelling,
  attention = 0,
  publishMethod,
  onPublishMethodChange,
  onAddPostLink,
  resolvedPostType,
  boardPickerOpen,
  onBoardPickerOpenChange,
}: Props) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const platform = catalog.resolve(doc.platform_id)
  const campaignQuery = useCampaign(doc.campaign_id)
  const campaign = campaignQuery.data
  // `awaiting`, not `isLoading` — see `lib/fetched`.
  const campaignPending = awaiting(campaignQuery)
  // The same source the route resolves the method against, so the two can't
  // disagree. `unknown` holds the picker: "manual publish" is a promise about
  // what happens to this post, and it waits until we can keep it.
  const autoPublish = useAutoPublishState(platform?.zernioId)
  const views = catalog.views
  const flashing = useAttentionFlash(attention)
  // A copy of this post already exists outside Ogen, so the channel it went
  // out on is history rather than a setting (CON-251). The account slot was
  // already doing this — `canEditPublishingAccount` is the same rule — and the
  // two pickers beside it now read the same way.
  const locked = isSubmitted(doc.status)
  // The empty slug is a draft's privilege (`canBeAutomatic`), so a post that
  // has left `draft` cannot be talked back into Auto: the save that followed
  // could only ever be refused.
  const autoOffered = canBeAutomatic(doc.status)
  const telegram = platform?.zernioId === TELEGRAM
  const [addingChat, setAddingChat] = useState(false)
  const postToOn = useFeatureFlag('post-to')
  const pinterest = platform?.zernioId === PINTEREST
  const { start: startConnect, modal: connectModal } = useConnectPlatform()

  // platform id → post-type slugs enabled on this campaign.
  const campaignPostTypes = useMemo(
    () =>
      new Map(
        (campaign?.target_platforms ?? []).map((tp) => [
          tp.id,
          new Set(tp.post_types),
        ]),
      ),
    [campaign],
  )
  // platform id → post-type slugs a CONNECTED publisher supports.
  const connectedPostTypes = useMemo(
    () =>
      new Map(
        views.map((v) => [
          v.platform.id,
          new Set(v.available.map((pt) => pt.slug)),
        ]),
      ),
    [views],
  )

  // While it is loading the triggers are disabled (`campaignPending` below),
  // so the unfiltered fallback is what an *errored* campaign leaves behind —
  // an over-wide menu beats no menu once there is nothing left to wait for.
  //
  // Drawn from the views rather than the dictionary since CON-292: the picker
  // stores a sqid, which only the server's row carries, and a platform an
  // operator has disabled should stop being offered — both of which the view
  // answers and a bare dictionary entry cannot.
  const campaignPlatforms = campaign
    ? views.filter((v) => (campaignPostTypes.get(v.platform.id)?.size ?? 0) > 0)
    : views
  // Shared with the Auto resolver rather than computed here, so the format a
  // post arrives at on its own is always one this menu would have offered.
  const campaignTypes = useCampaignPostTypes(doc.campaign_id, doc.platform_id)

  // The publishing account comes from the backend: one of the connected
  // publisher's accounts for the attached platform, not the app user. Shared
  // with the preview panel, which has to render as that same account.
  const account = usePublishingAccount(
    doc.platform_id,
    doc.social_account_id,
    doc.social_account,
  )

  // The pin's board, for the selector's trigger: the post's, the campaign's
  // or the account's, as the Board row resolves it.
  const pinBoards = usePinterestBoards(
    pinterest ? account.account?.id : undefined,
  )
  const pinBoard = pinterest
    ? resolvePinBoard(
        doc,
        campaign,
        doc.platform_id,
        account.account?.id,
        pinBoards.data?.boards,
      )
    : null

  // Another account of the same network: a forum topic is a place in one
  // chat and a board a place on one Pinterest account, so neither survives.
  // The server drops both on the same change.
  const leaveAccount = (d: Post) => {
    clearTopic(d)
    if (d.platform_options?.pinterest) {
      setPinOption(d, 'board_id', undefined)
      setPinOption(d, 'board_name', undefined)
    }
  }

  const selectAccount = (accountId: string) => {
    if (accountId === doc.social_account_id) return
    changeDoc((d) => {
      d.social_account_id = accountId
      leaveAccount(d)
    })
  }

  // Moves the post to another platform, by today's rules for its post type.
  const movePlatform = (d: Post, platformId: string) => {
    d.platform_id = platformId
    // The account belongs to the platform it was picked under, so it
    // never survives the move — keeping it would send the server an
    // `account_platform_mismatch` on the next schedule.
    d.social_account_id = ''
    // So do the platform's own options: another platform refuses them.
    if (d.platform_options) d.platform_options = {}
    if (!platformId) {
      // A post type without a platform is meaningless.
      d.platform_post_type = ''
      return
    }
    // An automatic post carries no slug and wants none: picking one here
    // would answer a question the author deliberately left open, and the
    // resolver re-answers it against the new platform's rules anyway.
    if (isAutoPostType(d.platform_post_type)) return
    // Keep the post type when the new platform supports the same slug,
    // otherwise prefer the campaign's first enabled type for it. Both
    // sides read the selectable list, so switching platforms can never
    // land the post on a video type the picker would not have offered.
    const next = catalog.resolve(platformId)
    const types = releasedPostTypes(next)
    if (next && !types.some((t) => t.slug === d.platform_post_type)) {
      const camp = campaignPostTypes.get(platformId)
      const preferred = types.find((t) => camp?.has(t.slug)) ?? types[0]
      d.platform_post_type = preferred?.slug ?? ''
    }
  }

  const selectPlatform = (platformId: string) => {
    if (platformId === doc.platform_id) return
    changeDoc((d) => movePlatform(d, platformId))
  }

  // The "Post to" pick: platform, account and board in one change, so one
  // save carries all three.
  const selectPostTo = ({ platformId, accountId, board }: PostToChoice) => {
    const samePlace =
      platformId === doc.platform_id && accountId === doc.social_account_id
    if (samePlace && !board) return
    changeDoc((d) => {
      if (platformId !== d.platform_id) movePlatform(d, platformId)
      else if (accountId !== d.social_account_id) leaveAccount(d)
      d.social_account_id = accountId
      if (board) setPinBoard(d, board)
    })
  }

  const selectPostType = (slug: string) => {
    if (slug === doc.platform_post_type) return
    changeDoc((d) => {
      d.platform_post_type = slug
    })
  }

  const setScheduledAt = (iso: string | null) => {
    changeDoc((d) => {
      d.scheduled_at = iso
    })
  }

  const methodOpen =
    doc.status === 'draft' || doc.status === 'ready_for_publish'

  return (
    <SettingList
      className={cn(
        // Blocked-action feedback: shake, then the ring fades out. Defined in
        // index.css because the ring's colour is animated, and it uses
        // `outline` rather than `border` so nothing reflows.
        flashing && 'animate-attention',
      )}
    >
      {postToOn ? (
        <Row label={t('postTo.label')}>
          <PostToSelector
            platforms={campaignPlatforms}
            platformView={views.find((v) => v.platform.id === doc.platform_id)}
            account={account}
            boardName={
              pinBoard && !pinBoard.missing ? pinBoard.name : undefined
            }
            boardId={pinBoard?.id}
            disabled={campaignPending}
            readOnly={locked}
            onSelect={selectPostTo}
            onDeselect={() => selectPlatform('')}
            onConnect={(view) => startConnect(view)}
          />
          {connectModal}
        </Row>
      ) : (
        <Row label={t('posts.editor.settings.platform')}>
          <PlatformPicker
            platform={platform}
            platforms={campaignPlatforms}
            disabled={campaignPending}
            readOnly={locked}
            onSelect={selectPlatform}
          />
        </Row>
      )}
      {/* Post types and accounts are a property of the platform, so there
              is nothing to choose from until one is picked — the rows are
              left out rather than shown empty under its warning. */}
      {platform && (
        <>
          <Row label={t('posts.editor.settings.postType')}>
            <PostTypePicker
              platform={platform}
              selected={doc.platform_post_type}
              types={campaignTypes}
              connectedSlugs={
                connectedPostTypes.get(doc.platform_id) ?? EMPTY_SLUGS
              }
              auto={autoOffered}
              resolved={resolvedPostType}
              disabled={campaignPending}
              readOnly={locked}
              onSelect={selectPostType}
            />
          </Row>
          {postToOn ? (
            telegram &&
            account.account &&
            isGroupChat(account.account.chat_type) && (
              <Row label="">
                <span className="text-xs text-tertiary-foreground">
                  <GroupSenderNote chat={chatName(account.account)} />
                </span>
              </Row>
            )
          ) : (
            <Row
              label={t('posts.editor.settings.account')}
              note={
                telegram &&
                account.account &&
                isGroupChat(account.account.chat_type) ? (
                  <GroupSenderNote chat={chatName(account.account)} />
                ) : undefined
              }
            >
              <AccountSlot
                account={account}
                platformName={platform.name}
                editable={canEditPublishingAccount(doc.status)}
                onSelect={selectAccount}
                telegram={
                  telegram
                    ? { onAddChat: () => setAddingChat(true) }
                    : undefined
                }
              />
            </Row>
          )}
          {pinterest && (
            <PinBoardRow
              doc={doc}
              account={account.account}
              changeDoc={changeDoc}
              readOnly={locked}
              open={boardPickerOpen}
              onOpenChange={onBoardPickerOpenChange}
            />
          )}
          {telegram && account.account?.chat_type === 'supergroup' && (
            <TopicRow
              doc={doc}
              account={account.account}
              changeDoc={changeDoc}
              readOnly={locked}
            />
          )}
          {telegram && (
            <TelegramConnectDialog
              open={addingChat}
              onClose={() => setAddingChat(false)}
            />
          )}
        </>
      )}
      <Row label={t('posts.editor.settings.date')}>
        <SchedulingDetails
          post={doc}
          cancelling={cancelling}
          onChange={setScheduledAt}
          onAddPostLink={onAddPostLink}
        />
      </Row>
      {/* Only while the fork is still ahead of the post. Once it is
              scheduled the status itself records which way it went. */}
      {methodOpen && (
        <Row label={t('posts.editor.settings.publishing')}>
          {autoPublish === 'unknown' ? (
            <Skeleton className="h-4 w-28" />
          ) : (
            <PublishMethodPicker
              method={publishMethod}
              onChange={onPublishMethodChange}
              platformName={platform?.name ?? null}
              hasAccount={account.connected}
              autoAllowed={autoPublish === 'allowed'}
            />
          )}
        </Row>
      )}
    </SettingList>
  )
}

/**
 * The Overview's Telegram section, after Publishing: the three switches that
 * shape how the message arrives. Only on a Telegram post.
 */
export function TelegramSection({
  doc,
  changeDoc,
}: {
  doc: Post
  changeDoc: (fn: (p: Post) => void) => void
}) {
  return (
    <TelegramOptions
      doc={doc}
      changeDoc={changeDoc}
      readOnly={isSubmitted(doc.status)}
    />
  )
}

/**
 * The inputs to writing the post that are not about publishing it: the
 * campaign phase, the voice and audience, the format. The foot of the
 * Overview tab — set once, if at all.
 */
export function WritingSettings({
  doc,
  changeDoc,
  onRewrite,
}: {
  doc: Post
  changeDoc: (fn: (p: Post) => void) => void
  /** Asks the post assistant to rewrite the post by this instruction. */
  onRewrite?: (instruction: string) => void
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const telegram = catalog.resolve(doc.platform_id)?.zernioId === TELEGRAM
  const pinterest = catalog.resolve(doc.platform_id)?.zernioId === PINTEREST
  const formatsEnabled = useFeatureFlag('content-formats')
  const campaign = useCampaign(doc.campaign_id).data
  const locked = isSubmitted(doc.status)
  const phases = campaign?.campaign_type?.phases ?? []
  const phaseOptions = [
    { id: NO_PHASE, displayValue: t('posts.editor.settings.noPhase') },
    ...phases.map((ph) => ({ id: ph.id, displayValue: ph.name })),
  ]
  const selectPhase = (id: string) =>
    changeDoc((d) => {
      d.campaign_type_phase_id = id === NO_PHASE ? null : id
    })

  return (
    <>
      {telegram && (
        <TelegramWriting
          onRewrite={onRewrite}
          disabled={isSubmitted(doc.status)}
        />
      )}
      {pinterest && (
        <PinterestWriting
          onRewrite={onRewrite}
          disabled={isSubmitted(doc.status)}
        />
      )}
      <SettingList>
        {phases.length > 0 && (
          <Row label={t('posts.editor.settings.phase')}>
            <Mark>
              <FlagIcon />
            </Mark>
            <TextSelect
              variant="inline"
              size="sm"
              value={doc.campaign_type_phase_id ?? NO_PHASE}
              onValueChange={selectPhase}
              elements={phaseOptions}
              disabled={locked}
              ariaLabel={t('posts.editor.settings.phase')}
            />
          </Row>
        )}
        <PostBrandSection post={doc} />
        {formatsEnabled && (
          <PostFormatSection post={doc} changeDoc={changeDoc} />
        )}
      </SettingList>
    </>
  )
}

/**
 * Stands in for a platform with no connected post types — a shared frozen
 * value rather than a fresh `new Set()` per render, which would be a changed
 * prop on every keystroke of the autosave.
 */
const EMPTY_SLUGS: ReadonlySet<string> = new Set()

/**
 * Holds a flash on for ATTENTION_MS after each blocked press. `attention` is
 * the press's time rather than a counter, because the press is also what
 * opens this tab: a tab mounting on a press a moment ago flashes too, and one
 * mounting long after an old press does not.
 */
function useAttentionFlash(attention: number): boolean {
  const [flashing, setFlashing] = useState(false)

  useEffect(() => {
    if (!attention || Date.now() - attention > FRESH_MS) return
    setFlashing(false)
    // Two frames: drop the class, let the browser paint, then re-add it so
    // the animation restarts from the top on a repeat press.
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setFlashing(true))
    })
    const timer = setTimeout(() => setFlashing(false), ATTENTION_MS + 50)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
    }
  }, [attention])

  return flashing
}
