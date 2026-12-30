import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { outsideCampaign, takesType } from '@/lib/campaignTarget'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/page-primitives/PageContainer'
import { PageLoader } from '@/components/page-primitives/PageLoader'
import { PageError } from '@/components/page-primitives/PageError'
import { Explainer } from '@/components/page-primitives/Explainer'
import { ScrollArea } from '@/components/ui/scroll-area'
import { UpgradeDialog } from '@/components/entitlements/UpgradeDialog'
import { useUpgradeGate } from '@/components/entitlements/useUpgradeGate'
import { acceptAttribute } from '@/lib/postMedia'
import { toast } from '@/stores/toastStore'
import { PostContentEditor } from '@/components/posts/PostContentEditor'
import { ThreadSummary } from '@/components/posts/sequence/ThreadSummary'
import { ThreadSplitOffer } from '@/components/posts/sequence/ThreadSplitOffer'
import {
  threadLineInput,
  threadLineWords,
} from '@/components/posts/sequence/threadLineInput'
import { useThreadDrop } from '@/components/posts/sequence/useThreadDrop'
import {
  followFiles,
  homeOf,
  type FileHomes,
} from '@/components/posts/sequence/threadFiles'
import { PostLockNotice } from '@/components/posts/PostLockNotice'
import { PostFailureNotice } from '@/components/posts/PostFailureNotice'
import { PostPerformanceSection } from '@/components/analytics/PostPerformanceSection'
import { AcrossPlatformsCard } from '@/components/analytics/AcrossPlatformsCard'
import { usePostPerformance } from '@/hooks/usePostPerformance'
import { PostMediaCard } from '@/components/posts/PostMediaCard'
import { PostOverviewTab } from '@/components/posts/editor/PostOverviewTab'
import { PostChecksTab } from '@/components/posts/editor/PostChecksTab'
import {
  PostSideColumn,
  type PostTabBadge,
} from '@/components/posts/editor/PostSideColumn'
import { PostBar } from '@/components/posts/editor/PostBar'
import { PostSourcesCard } from '@/components/posts/sources/PostSourcesCard'
import { DeletePostDialog } from '@/components/posts/DeletePostDialog'
import { PublishedUrlDialog } from '@/components/posts/PublishedUrlDialog'
import { PostPreviewPanel } from '@/components/posts/preview/PostPreviewPanel'
import { PostQualityPanelView } from '@/components/posts/quality/PostQualityPanelView'
import { TitleHighlights } from '@/components/posts/quality/TitleHighlights'
import { PostVersionsPanel } from '@/components/posts/versions/PostVersionsPanel'
import { PostNotesCard } from '@/components/posts/notes/PostNotesCard'
import {
  BuiltFromIdeas,
  PlannedPostPanel,
} from '@/components/posts/PlannedPostPanel'
import { PostFirstCommentCard } from '@/components/posts/firstComment/PostFirstCommentCard'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSplitThread } from '@/hooks/useSplitThread'
import { usePostLanguage } from '@/hooks/usePostLanguage'
import { duplicateTargets, splitOffer } from '@/lib/threadSplit'
import { contentLimitFor } from '@/lib/platformLimits'
import type { PostTab } from '@/lib/postTabs'
import { threadIdFor, useAssistantStore } from '@/stores/assistantStore'
import { charCount } from '@/lib/socialText'
import { firstCommentFit, hasFirstComment } from '@/lib/firstComment'
import { formatDate, formatNumber } from '@/lib/intl'
import {
  hasThreadBreaks,
  planThread,
  runtPositions,
  SEQUENCE_SLUG,
  THREAD_BREAKS_RULE,
} from '@/lib/threadSequence'
import { connectedAccounts, getPostTypeLabel } from '@/lib/platformDictionary'
import { adaptTargets } from '@/lib/adaptTargets'
import { canBeAutomatic, type UnfitReason } from '@/lib/postTypeAuto'
import type { PostCheck } from '@/lib/postValidation'
import { useCampaign } from '@/hooks/useCampaigns'
import { useTitleDraft } from '@/hooks/useTitleDraft'
import {
  postKey,
  usePost,
  type DraftRef,
  type ServerWrite,
  type TransitionExtras,
  type TransitionStatusResult,
  type VerifyExternalResult,
} from '@/hooks/usePost'
import { usePostAssessment } from '@/hooks/usePostAssessment'
import { useQualityHighlights } from '@/hooks/useQualityHighlights'
import { usePostMedia } from '@/hooks/usePostMedia'
import { usePostNotes } from '@/hooks/usePostNotes'
import { usePostStatusActions } from '@/hooks/usePostStatusActions'
import { useDuplicatePost } from '@/hooks/usePosts'
import { AdaptationStrip } from '@/components/posts/editor/AdaptationStrip'
import { AdaptedFrom } from '@/components/posts/editor/AdaptedFrom'
import { AdaptationsSection } from '@/components/posts/adaptations/AdaptationsSection'
import {
  AdaptMenu,
  type AdaptRow,
  type DuplicateRow,
} from '@/components/posts/adaptations/AdaptMenu'
import { MessageMenuItems } from '@/components/posts/adaptations/MessageMenuItems'
import { BehindOriginalNotice } from '@/components/posts/adaptations/BehindOriginalNotice'
import { useMessageActions } from '@/components/posts/adaptations/useMessageActions'
import { useAutoPublishAllowlist } from '@/hooks/useAutoPublishAllowlist'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { usePostArrowNavigation } from '@/hooks/usePostNavigation'
import { usePublishStatus } from '@/hooks/usePublishStatus'
import { cn } from '@/lib'
import { downloadMarkdown } from '@/lib/downloadMarkdown'
import { resolvePublishMethod } from '@/lib/autoPublish'
import {
  isSubmitted,
  type PostStatusBlocker,
  type PublishMethod,
} from '@/lib/postStatusMachine'
import { getPost, type CancelTarget } from '@/services/api/posts'
import type { PostNote } from '@/services/api/postNotes'
import type { Post, PostStatus } from '@/types/posts'
import {
  DeleteFromTelegramDialog,
  LiveEditNotice,
  TelegramCounter,
  TelegramFailureNotice,
} from '@/components/telegram/PostTelegram'
import {
  chatName,
  liveEditErrorMessage,
  unpublishErrorMessage,
} from '@/lib/telegramPost'
import type { TelegramBarActions } from '@/components/posts/editor/PostBar'
import {
  useLiveEdit,
  useTelegramConnectInfo,
  useUnpublishPost,
} from '@/hooks/useTelegram'
import {
  isGroupChat,
  publishedLength as measurePublished,
  TELEGRAM,
} from '@/lib/telegramText'
import { AltTextDialog } from '@/components/posts/AltTextControl'
import { MAX_ALT_TEXT_CHARS } from '@/lib/altText'
import { CropDialog } from '@/components/pinterest/CropDialog'
import { DuplicateToPinterestDialog } from '@/components/pinterest/DuplicateToPinterestDialog'
import { AiLabelCard, LinkCard } from '@/components/pinterest/PinEditor'
import {
  PinEditingNote,
  PinOutcomeNotice,
} from '@/components/pinterest/PinOutcomeNotice'
import {
  PIN_BLOCK,
  pinChecks,
  readKeptShapes,
  writeKeptShapes,
} from '@/components/pinterest/pinChecks'
import { PinsForLink } from '@/components/pinterest/PinsForLink'
import {
  pinFailureCode,
  spacedDate,
  useLinkPins,
} from '@/components/pinterest/pinRules'
import {
  useLinkPreview,
  usePinterestBoards,
  usePostAdvice,
} from '@/hooks/usePinterest'
import { PINTEREST, resolvePinBoard } from '@/lib/pinterest'
import type { PostAttachmentWithValidation } from '@/types/attachments'

export const Route = createFileRoute(
  '/_authenticated/campaigns/$campaignId_/posts/$postId',
)({
  staticData: { help: 'post' },
  component: PostPage,
})

function PostPage() {
  const { t } = useTranslation()
  const { campaignId, postId } = Route.useParams()
  const {
    doc,
    changeDoc,
    transitionStatus,
    verifyExternal,
    schedule,
    cancelScheduled,
    cancelling,
    saving,
    saveNow,
    draftRef,
    serverWrite,
    catchUpOnNextSave,
    catchUpQueued,
    loading,
    error,
  } = usePost(postId)

  if (loading) {
    return (
      <PageContainer>
        <PageLoader />
      </PageContainer>
    )
  }

  if (error || !doc) {
    return (
      <PageContainer>
        <PageError header={t('posts.editor.notFound')} />
      </PageContainer>
    )
  }

  return (
    <PostEditorSurface
      // A different post is a different document, not new props for this one.
      // The surface holds page-local state that only makes sense against the
      // post it was opened on — the title draft, the auto/manual choice, the
      // blocked-action flash — and until the arrow keys (`usePostArrowNavigation`)
      // there was no way to reach one post from another without the loader
      // unmounting it in between. Arriving on a post already in cache skips
      // that loader entirely, so the identity has to be stated.
      key={postId}
      doc={doc}
      changeDoc={changeDoc}
      transitionStatus={transitionStatus}
      verifyExternal={verifyExternal}
      schedule={schedule}
      cancelScheduled={cancelScheduled}
      cancelling={cancelling}
      saving={saving}
      saveNow={saveNow}
      draftRef={draftRef}
      serverWrite={serverWrite}
      catchUpOnNextSave={catchUpOnNextSave}
      catchUpQueued={catchUpQueued}
      campaignId={campaignId}
    />
  )
}

/**
 * Why Auto found no format, as catalogue keys.
 *
 * A table of *keys* rather than of copy, so it can sit at module scope without
 * freezing whichever language loaded first — the sentences are looked up at the
 * point of use, on every render.
 */
const UNFIT_KEY = {
  'too-long': 'posts.postType.autoUnfit.tooLong',
  'media-kind': 'posts.postType.autoUnfit.mediaKind',
  'too-many': 'posts.postType.autoUnfit.tooMany',
  'no-candidates': 'posts.postType.autoUnfit.noCandidates',
  // `satisfies` rather than an annotation: the reasons stay exhaustively
  // checked, and the values keep their literal types so `t` can still tell
  // these are real catalogue keys.
} as const satisfies Record<UnfitReason, string>

type PostEditorSurfaceProps = {
  doc: Post
  changeDoc: (fn: (p: Post) => void) => void
  transitionStatus: (
    next: PostStatus,
    extra?: TransitionExtras,
  ) => Promise<TransitionStatusResult>
  verifyExternal: (url: string) => Promise<VerifyExternalResult>
  schedule: () => Promise<TransitionStatusResult>
  cancelScheduled: (target: CancelTarget) => Promise<TransitionStatusResult>
  cancelling: boolean
  saving: boolean
  /** Writes any pending edit now — see `usePost`'s `saveNow`. */
  saveNow: () => Promise<boolean>
  /** The body's own held keystrokes — see `usePost`'s `draftRef`. */
  draftRef: DraftRef
  /** A server write around the autosave — see `usePost`'s `serverWrite`. */
  serverWrite: ServerWrite
  /** A carry-over's catch-up on the next save — see `usePost`. */
  catchUpOnNextSave: (versionId: string | null) => void
  catchUpQueued: () => boolean
  campaignId: string
}

/**
 * What the preview draws for a thread whose rules have not loaded yet: the
 * chain is unknown, so it waits — rather than drawing the whole body as one
 * post, which is not what will publish.
 */
const LOADING_THREAD = planThread({
  chain: true,
  content: '',
  preview: undefined,
  attachments: [],
  imageCap: null,
  videoCap: null,
})

/**
 * The blockers whose fix is in the writing column, so a press they stop opens
 * the Checks tab rather than the Overview's publishing list.
 */
const READ_OFF_CHECKS = new Set<PostStatusBlocker['field']>([
  'first_comment',
  'content',
  'title',
  'cta_url',
])

function PostEditorSurface({
  doc,
  changeDoc,
  transitionStatus,
  verifyExternal,
  schedule,
  cancelScheduled,
  cancelling,
  saving,
  saveNow,
  draftRef,
  serverWrite,
  catchUpOnNextSave,
  catchUpQueued,
  campaignId,
}: PostEditorSurfaceProps) {
  // Only the thread-sequence copy reads this today — the rest of this screen
  // is still hard-coded English awaiting the CON-174 pass.
  const { t } = useTranslation()
  const [titleDraft, setTitleDraft] = useTitleDraft(doc.title)
  const titleRef = useRef<HTMLTextAreaElement | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  // Opened by Mark as published (the 'verify' mechanism), and by the
  // Settings tab for a post that published without a link.
  const [publishedUrlOpen, setPublishedUrlOpen] = useState(false)
  // When a status action was last pressed while blocked; the Settings tab
  // opens and flashes the fields that are missing.
  const [attention, setAttention] = useState(0)

  // Auto vs manual publishing. Page-local on purpose: the server has no
  // field for it — it's expressed by which status Schedule lands on — so it
  // only has to survive until the button is pressed.
  const [publishMethod, setPublishMethod] = useState<PublishMethod>('auto')

  // A copy of this post already exists outside Ogen — Zernio holds the
  // submission, or the network holds the post — so the document below is the
  // record of it rather than a draft (CON-251). Every surface on this screen
  // asks the one predicate; the cards that already knew about `published`
  // (media, the date, the account) now answer through it too.
  const locked = isSubmitted(doc.status)

  // Resolved against the post's *current* platform rather than stored, so
  // switching to a channel the workspace hasn't allowlisted drops the post to
  // manual on the spot. Derived instead of an effect: there is no moment where
  // the state says "auto" and the platform says otherwise.
  const { data: autoPublishAllowlist, isPending: allowlistPending } =
    useAutoPublishAllowlist()
  // The allowlist is kept by `zernio_id` (CON-292); the post holds a row sqid,
  // so the catalog translates before the two are compared.
  const {
    row: platformRow,
    resolve: platformInfo,
    views: catalogViews,
  } = usePlatformCatalog()
  const effectivePublishMethod = resolvePublishMethod(
    publishMethod,
    autoPublishAllowlist,
    platformRow(doc.platform_id)?.zernio_id,
  )
  // Telegram's chats, caption limit, live edit and delete (CON-592).
  const isTelegram = platformInfo(doc.platform_id)?.zernioId === TELEGRAM
  // A pin's board, link, cover, label, checks and crop (CON-591).
  const isPinterest = platformInfo(doc.platform_id)?.zernioId === PINTEREST
  const textRules = platformRow(doc.platform_id)?.text_constraints

  // Attachments, the platform's post-type rules and the checks derived from
  // both. Called once here because the media card and the validations
  // section are two views of the same state (and share upload progress) — and
  // because it is where the post's *effective* type is decided: an automatic
  // post carries no slug, and the format it publishes as is derived from the
  // body and the attachments this hook already holds (`lib/postTypeAuto`).
  const media = usePostMedia(doc)
  // Whether this post publishes as a chain rather than as one post (CON-196).
  // Derived from the effective type, so an automatic post that resolved to
  // `thread` renders as the chain it will publish as.
  const isSequence = media.sequence

  // Which of the platform's connected accounts this post publishes as
  // (CON-150). Resolved here because two consumers must agree: the
  // quick-settings bar offers the choice, and Schedule is blocked without
  // one when the platform has more than a single account.
  const account = usePublishingAccount(
    doc.platform_id,
    doc.social_account_id,
    doc.social_account,
  )

  // The pin's board as the server would pick it, its advice, and where its
  // link really goes (CON-591).
  const pinBoards = usePinterestBoards(
    isPinterest ? account.account?.id : undefined,
  )
  const pinCampaign = useCampaign(campaignId).data
  const pinBoard =
    isPinterest && account.account
      ? resolvePinBoard(
          doc,
          pinCampaign,
          doc.platform_id,
          account.account.id,
          pinBoards.data?.boards,
        )
      : null
  const advice = usePostAdvice(
    doc.id,
    doc.updated_at,
    isPinterest,
    media.attachments
      .map((a) => `${a.id}:${a.width}x${a.height}:${a.alt_text.trim() ? 1 : 0}`)
      .join(','),
  )
  const linkPreview = useLinkPreview(isPinterest ? (doc.cta_url ?? '') : '')
  const linkPins = useLinkPins(doc, isPinterest)
  const spacedTo = isPinterest ? spacedDate(doc, linkPins) : null
  const [boardPickerOpen, setBoardPickerOpen] = useState(false)
  const [cropping, setCropping] = useState<PostAttachmentWithValidation | null>(
    null,
  )
  const [describing, setDescribing] =
    useState<PostAttachmentWithValidation | null>(null)
  const [linkFocus, setLinkFocus] = useState(0)
  const [preparingCopy, setPreparingCopy] = useState(false)
  const [keptShapes, setKeptShapes] = useState(() => readKeptShapes(doc.id))
  // A carry-over is out (CON-639): the title and body hold still.
  const [carrying, setCarrying] = useState(false)
  const [pinDuplicate, setPinDuplicate] = useState<{
    platformId: string
    /** Opened from Adapt: the pin is an adaptation, on this account. */
    link?: boolean
    accountId?: string
  } | null>(null)

  // The first comment (CON-361), measured against the effective type's limit.
  // One answer read three times — by the card, the checks bar and the status
  // actions — so a comment the bar calls a failure is always one the buttons
  // refuse. `null` when there is no comment to measure.
  const firstCommentTarget = t('posts.firstComment.target', {
    platform: platformInfo(doc.platform_id)?.name ?? '',
    type: getPostTypeLabel(platformInfo(doc.platform_id), media.postType),
  })
  const firstComment = useMemo(
    () =>
      hasFirstComment({ first_comment: doc.first_comment })
        ? firstCommentFit(doc.first_comment, media.maxFirstCommentChars)
        : null,
    [doc.first_comment, media.maxFirstCommentChars],
  )
  const firstCommentBlocker =
    firstComment?.state === 'over'
      ? t('posts.firstComment.blocker.over', {
          limit: formatNumber(firstComment.limit),
        })
      : firstComment?.state === 'unsupported'
        ? t('posts.firstComment.blocker.unsupported', {
            target: firstCommentTarget,
          })
        : undefined

  // What a pin is held to (CON-591): the blocks the server refuses it on and
  // the advice it gives, as Checks rows with their fixes.
  const pinRows = useMemo<PostCheck[]>(() => {
    if (!isPinterest) return []
    return pinChecks(t, {
      post: doc,
      constraints: textRules,
      board: pinBoard,
      boardPending: !!account.account && pinBoards.isPending,
      boardFailed: !!account.account && pinBoards.isError,
      autoPublish: effectivePublishMethod === 'auto',
      handle: account.account?.username || undefined,
      finalUrl: linkPreview.data?.final_url,
      advice: advice.data ?? [],
      attachments: media.attachments,
      keptShape: keptShapes,
      spacedTo,
      locked,
      actions: {
        useLink: (url) =>
          changeDoc((d) => {
            d.cta_url = url
          }),
        pickBoard: () => {
          setTab('overview')
          setBoardPickerOpen(true)
        },
        crop: setCropping,
        keepShape: (id) => {
          const next = new Set(keptShapes)
          next.add(id)
          setKeptShapes(next)
          writeKeptShapes(doc.id, next)
        },
        writeAltText: setDescribing,
        addLink: () => setLinkFocus((n) => n + 1),
        moveTo: (iso) =>
          changeDoc((d) => {
            d.scheduled_at = iso
          }),
        retryBoards: () => void pinBoards.refetch(),
      },
    })
    // `setTab` is the store's own, stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isPinterest,
    doc,
    textRules,
    pinBoard,
    account.account,
    pinBoards.isPending,
    pinBoards.isError,
    pinBoards.refetch,
    effectivePublishMethod,
    linkPreview.data?.final_url,
    advice.data,
    media.attachments,
    keptShapes,
    spacedTo,
    locked,
    changeDoc,
    t,
  ])
  const pinBlockers = useMemo(
    () =>
      pinRows
        .filter((c) => c.id.startsWith(PIN_BLOCK) && c.status === 'fail')
        .map((c) => ({
          field:
            c.id === `${PIN_BLOCK}board`
              ? ('board' as const)
              : c.id === `${PIN_BLOCK}link`
                ? ('cta_url' as const)
                : ('title' as const),
          message: c.detail ?? c.label,
          autoOnly: c.id === `${PIN_BLOCK}board`,
        })),
    [pinRows],
  )

  // Leaving `draft` is where an automatic post's format stops being derived and
  // becomes a fact about the record.
  //
  // A draft holds the empty slug for its whole life and the resolution is
  // worked out on every render, which is what keeps it in step with the words.
  // The server has no such notion, and draws the line in exactly one place:
  // `requirePlatformIfNotDraft` rejects any PUT carrying an empty post type
  // under any status but `draft`. So that edge is the last moment the slug can
  // be written, not merely a good one — a post that crossed it still empty
  // could not be saved again at all.
  //
  // Written through `changeDoc` rather than a PUT of its own, deliberately.
  // That is one synchronous write into the same pending edit `schedule` flushes
  // first, so the slug rides the autosave the user's last keystroke was already
  // going to send — no extra round trip, and no window where the record and the
  // schedule request disagree about what this post is.
  //
  // A thread that came to one message leaves by the same door, for the mirror
  // reason (CON-284): the platforms have no such object, and the publish gate
  // refuses a chain under two messages. So the slug it leaves with is the
  // ordinary format the post already is — and that is the whole of it, because
  // the segments are the server's own arithmetic over the body and it clears
  // them itself the moment the type stops being `thread`. The attachments keep
  // their `segment_index`: nothing reads it off a post that is not a thread,
  // and leaving it is what brings the assignments back if the body grows a
  // second message again. Note the server still refuses to *write* one onto a
  // post that is not a thread — R2 relaxed the other direction, where a thread
  // attachment no longer has to carry one — so this is stale data left in
  // place deliberately, not a field being set.
  const pinResolvedPostType = useCallback(() => {
    const demoted = media.demotedType
    if (demoted) {
      changeDoc((d) => {
        d.platform_post_type = demoted
      })
      return
    }
    if (media.auto?.state !== 'resolved') return
    const slug = media.auto.slug
    changeDoc((d) => {
      d.platform_post_type = slug
    })
  }, [media.auto, media.demotedType, changeDoc])

  // The side column's tab, one choice for every post. Everything that used to
  // open in the right rail is a tab here now, so the rail stays the
  // assistant's and Ogen can help with any of it.
  const tab = useSettingsStore((s) => s.postTab)
  const setTab = useSettingsStore((s) => s.setPostTab)
  // A blocked press goes where the fix is: the Overview, its publishing list
  // flashing, for everything but the two the writing column holds — an
  // over-long first comment and breaks in a post that is not a thread — which
  // are read off the Checks tab.
  const flashBlockers = useCallback(
    (blockers: PostStatusBlocker[]) => {
      if (blockers.some((b) => !READ_OFF_CHECKS.has(b.field))) {
        setTab('overview')
        setAttention(Date.now())
      } else {
        setTab('checks')
      }
    },
    [setTab],
  )

  // A refusal the client did not see coming: the ready gate found breaks
  // between posts in a single post (`thread_breaks_in_single_post`) where
  // `hasThreadBreaks` found none — a body written elsewhere, or the two
  // tests drifting apart. It lands where the client's own finding would: the
  // Checks row with "Make it a thread", the Checks tab, and the catalogue's
  // words rather than the server's English. The finding is about the body it
  // refused on the platform it refused it for, so it holds only while both
  // are unchanged — another platform may take no threads, and no rule.
  const [refusedBreaks, setRefusedBreaks] = useState<{
    content: string
    platformId: string
  } | null>(null)
  const strayBreaks =
    media.strayBreaks ||
    (!isSequence &&
      refusedBreaks?.content === doc.content &&
      refusedBreaks.platformId === doc.platform_id)
  const content = doc.content
  const platformId = doc.platform_id
  const landRefusal = useCallback(
    (result: TransitionStatusResult): TransitionStatusResult => {
      if (result.ok || !result.rules?.includes(THREAD_BREAKS_RULE)) {
        return result
      }
      setRefusedBreaks({ content, platformId })
      setTab('checks')
      toast.error(t('posts.sequence.check.refused'), {
        description: t('posts.sequence.check.strayBreaks'),
      })
      return { ...result, handled: true }
    },
    [content, platformId, setTab, t],
  )

  const scheduleResolved = useCallback(async () => {
    pinResolvedPostType()
    return landRefusal(await schedule())
  }, [pinResolvedPostType, schedule, landRefusal])

  const transitionResolved = useCallback(
    async (next: PostStatus, extra?: TransitionExtras) => {
      // Every edge but the way back in, rather than a list of the ones that
      // commit the post: the server's rule is about the status the PUT carries,
      // not about how final it is, so Mark as ready and the manual-publish
      // Schedule (a plain PUT, unlike its auto-publish twin) need the slug just
      // as much as publishing does. Reopening to draft must not pin — that move
      // exists to make the post editable again, and freezing its format on the
      // way back in would be the opposite.
      if (!canBeAutomatic(next)) {
        pinResolvedPostType()
      }
      return landRefusal(await transitionStatus(next, extra))
    },
    [pinResolvedPostType, transitionStatus, landRefusal],
  )

  // Called once, here, and shared: the header button and the badge menu must
  // see the same in-flight guard, or one could fire a second transition
  // while the other's request is still open.
  const { buttons, back, pending } = usePostStatusActions({
    post: doc,
    transitionStatus: transitionResolved,
    schedule: scheduleResolved,
    cancelScheduled,
    requestVerification: () => setPublishedUrlOpen(true),
    cancelling,
    publishMethod: effectivePublishMethod,
    // The effective type, not the record's: an automatic post has no slug until
    // this very transition writes one, so reading the record would disable the
    // button that does the writing.
    context: {
      account,
      postType: media.postType,
      firstCommentBlocker,
      threadBreaksBlocker: strayBreaks
        ? t('posts.sequence.check.strayBreaks')
        : undefined,
      platformBlockers: pinBlockers,
    },
  })
  // Null unless something really is going to publish the post — see
  // `publishTiming` for which statuses those are.
  const publishStatus = usePublishStatus(doc)

  // The bottom bar's slot once there are no transitions left to put in it.
  // Offered on `published` alone, not on every locked status: a scheduled post
  // still has Unschedule to make, and duplicating one would be a second copy
  // of something that has not happened yet.
  const { run: runDuplicate, running: duplicating } =
    useDuplicatePost(campaignId)
  // What can be done to the post's message (CON-639), from the strip, the
  // Overview section and the bar's ⋮ alike.
  const message = useMessageActions(doc, campaignId)
  // ← / → step to the neighbouring post, unless the keypress belongs to a
  // field the user is typing in.
  usePostArrowNavigation(campaignId, doc.id)
  // The allowlist decides whether Schedule lands on auto or manual, so the
  // status actions wait for it too — scheduling a post the wrong way is not
  // something the user can see happening, let alone undo.
  const statusBusy = pending || cancelling || allowlistPending

  // Owned here rather than inside the Quality tab (CON-183): the Checks tab
  // shows the score and can start a run, and the Quality tab draws that same
  // run's progress. Two `usePostAssessment` instances would share the cached
  // result but not the run — one would stream while the other sat on its
  // "assess this post" empty state, offering a second one.
  // `doc.updated_at` so the first edit after a current score asks the server
  // again whether it still is — staleness is the server's call (CON-438).
  const quality = usePostAssessment(doc.id, doc.updated_at)
  const { assessment, assess: startAssessment, assessing } = quality
  // While the Quality tab is open, every suggestion's span is marked in the
  // title and the body, and the list and the post choose together (CON-441).
  const highlights = useQualityHighlights({
    assessment,
    open: tab === 'quality',
    title: titleDraft,
  })
  const { pick: pickHighlight, titleMarks } = highlights
  // A click inside a marked span in the title chooses its suggestion; the
  // caret still lands where it was put.
  const pickTitleHighlight = useCallback(
    (caret: number) => {
      const hit = titleMarks.find((m) => m.start <= caret && caret <= m.end)
      if (hit) pickHighlight(hit.index)
    },
    [titleMarks, pickHighlight],
  )
  // One gate for both places a run can be started — the Checks tab and the
  // Quality tab — because they start the same run and would otherwise
  // disagree about whether there is one left.
  const qualityGate = useUpgradeGate('quality_reviews_per_post')
  const runAssessment = qualityGate.intent(startAssessment)
  // Opening the breakdown is its own action, separate from starting a run: a
  // link that says "see the full breakdown" must not also spend a model call.
  const openQuality = useCallback(() => setTab('quality'), [setTab])
  // Notes (CON-188), on their own tab.
  const notes = usePostNotes(doc.id)
  const { edit: editNote } = notes
  const saveNote = useCallback(
    (note: PostNote, patch: { title: string; body: string }) =>
      editNote(note.id, patch),
    [editNote],
  )

  // Being on a post page is what makes its assistant thread available: the
  // thread is registered here and becomes the panel's active one. It outlives
  // this page — a running turn keeps going after navigation, and the thread
  // list is how the user gets back to it.
  const openThread = useAssistantStore((s) => s.openThread)
  const renameThread = useAssistantStore((s) => s.renameThread)
  const threadId = threadIdFor({ kind: 'post', postId: doc.id, campaignId })
  const assistantRunning = useAssistantStore(
    (s) => s.threads[threadId]?.status === 'running',
  )
  // The thread list leads every row with its campaign, so a post thread has to
  // carry its parent's name too. Cached from the campaign page in practice.
  const campaignQuery = useCampaign(campaignId)
  const campaignName = campaignQuery.data?.name
  const campaignTargets = campaignQuery.data?.target_platforms

  // Where the copy can go: this platform, then the campaign's others — each
  // either as it is, or split into a thread when it takes one and the body is
  // too long for a single post there (CON-558).
  // Where a copy of this post can go, per platform: own first, then the
  // campaign's, split into a thread where it would land too long (CON-558).
  const targetsFrom = useCallback(
    (
      source: Pick<Post, 'platform_id' | 'platform_post_type'>,
      length: number,
    ) => {
      const entry = (id: string) => campaignTargets?.find((tp) => tp.id === id)
      return duplicateTargets({
        sourcePlatformId: source.platform_id,
        sourceIsThread: source.platform_post_type === SEQUENCE_SLUG,
        campaignPlatformIds: campaignTargets?.map((tp) => tp.id) ?? [],
        length,
        takesThread: (id) =>
          !!platformRow(id)?.supported_post_types.includes(SEQUENCE_SLUG) &&
          // An empty selection is "no restriction" (`lib/campaignTarget`).
          takesType(entry(id)?.post_types, SEQUENCE_SLUG),
        singleLimit: (id) =>
          contentLimitFor(platformRow(id)?.text_constraints, ''),
      })
    },
    [campaignTargets, platformRow],
  )
  const copyTargets = useMemo(
    () => targetsFrom(doc, media.publishedLength),
    [targetsFrom, doc, media.publishedLength],
  )

  // Adapt copies the message's original, so what each copy becomes is
  // measured on the original — a long original split into a thread on X
  // even where this adaptation was shortened (CON-639).
  const originalId = doc.piece?.original_post_id
  const elsewhere = !!originalId && originalId !== doc.id
  const original = useQuery({
    queryKey: postKey(originalId ?? ''),
    queryFn: () => getPost(originalId!),
    enabled: elsewhere,
    staleTime: 30_000,
  }).data
  const adaptSourceTargets = useMemo(
    () =>
      elsewhere && original
        ? targetsFrom(original, charCount(original.content))
        : copyTargets,
    [elsewhere, original, targetsFrom, copyTargets],
  )

  // "Duplicate without linking" (CON-639): today's copy, on a published post
  // only, an unrelated draft. Another chat of the same Telegram workspace is a
  // target of its own: the copy keeps the platform and goes out through it.
  const duplicateRows = useMemo<DuplicateRow[] | undefined>(() => {
    if (doc.status !== 'published') return undefined
    const chats = isTelegram
      ? account.accounts.filter((a) => a.id !== doc.social_account_id)
      : []
    return [
      ...copyTargets.map((target) => {
        const platform = platformInfo(target.platformId)?.name ?? ''
        return {
          key: target.platformId,
          label: t(
            target.splits ? 'posts.duplicate.asThread' : 'posts.duplicate.asIs',
            { platform },
          ),
          // A pin from another network says first what the copy changes
          // and which account it goes out from (CON-591).
          run:
            platformInfo(target.platformId)?.zernioId === PINTEREST &&
            target.platformId !== doc.platform_id
              ? () => setPinDuplicate({ platformId: target.platformId })
              : () => runDuplicate(doc, target),
        }
      }),
      ...chats.map((a) => ({
        key: `chat-${a.id}`,
        label: t('telegram.duplicateChat', { chat: chatName(a) }),
        run: () =>
          runDuplicate(doc, {
            platformId: doc.platform_id,
            postType: '',
            splits: false,
            accountId: a.id,
          }),
      })),
    ]
  }, [
    isTelegram,
    account.accounts,
    doc,
    copyTargets,
    platformInfo,
    runDuplicate,
    t,
  ])

  // Adapt (CON-639): one row per account the message could have a post on,
  // on any status; a pick makes an adaptation of the original there.
  const adaptRows = useMemo<AdaptRow[]>(
    () =>
      adaptTargets({
        targets: adaptSourceTargets,
        accountsOf: (id) => {
          const view = catalogViews.find((v) => v.platform.id === id)
          return view ? connectedAccounts(view) : []
        },
        piece: doc.piece,
        self: {
          platformId: doc.platform_id,
          accountId: doc.social_account_id,
        },
      }).map((target) => {
        const info = platformInfo(target.platformId)
        const platform = info?.name ?? ''
        return {
          key: `${target.platformId}:${target.accountId ?? ''}`,
          label: target.accountName
            ? t('calendar.adaptations.platformAccount', {
                platform,
                account: target.accountName,
              })
            : platform,
          detail:
            target.postType === SEQUENCE_SLUG
              ? getPostTypeLabel(info, SEQUENCE_SLUG)
              : undefined,
          already: target.already,
          run:
            info?.zernioId === PINTEREST &&
            target.platformId !== doc.platform_id
              ? () =>
                  setPinDuplicate({
                    platformId: target.platformId,
                    accountId: target.accountId,
                    link: true,
                  })
              : () => runDuplicate(doc, target, { link: true }),
        }
      }),
    [adaptSourceTargets, catalogViews, doc, platformInfo, runDuplicate, t],
  )
  const adaptMenu = (variant: 'bar' | 'strip') => (
    <AdaptMenu
      rows={adaptRows}
      unlinked={duplicateRows}
      onSeveral={message.adaptMany}
      running={duplicating}
      variant={variant}
    />
  )

  // What this post did, once it is out there. The facts come off the document
  // because the wire carries none of them — the snapshot knows figures, not
  // which campaign this was for or what a "Single image" is called.
  const performanceFacts = useMemo(
    () => ({
      title: doc.title,
      // The wire slug, not our sqid: the analytics row names the platform by
      // slug, but it can come back without one (the demo's never has it), and
      // the per-platform measure rules (`platformMeasures`) only know slugs.
      platform: platformInfo(doc.platform_id)?.zernioId ?? doc.platform_id,
      format: doc.platform?.post_types[doc.platform_post_type] ?? '',
      publishedAt: doc.published_at,
      scheduledAt: doc.scheduled_at,
      campaign: campaignName,
      // Empty means unspecified, and a reconnect link pointing at "" would
      // name an account the connections screen has never heard of.
      socialAccountId: doc.social_account_id || null,
    }),
    [
      doc.title,
      doc.platform_id,
      platformInfo,
      doc.platform,
      doc.platform_post_type,
      doc.published_at,
      doc.scheduled_at,
      doc.social_account_id,
      campaignName,
    ],
  )
  const performance = usePostPerformance(
    doc.id,
    doc.status,
    doc.publisher_post_id,
    performanceFacts,
  )
  useEffect(() => {
    openThread({ kind: 'post', postId: doc.id, campaignId }, doc.title, '')
    // Only on arrival — the title is tracked separately so that retitling the
    // post doesn't yank the panel away from a thread the user is reading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openThread, doc.id, campaignId])

  useEffect(() => {
    renameThread(threadId, doc.title, campaignName?.trim())
  }, [renameThread, threadId, doc.title, campaignName])

  const autosizeTitle = useCallback(() => {
    const el = titleRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [])

  useEffect(() => {
    autosizeTitle()
  }, [titleDraft, autosizeTitle])

  const handleTitleChange = useCallback(
    (next: string) => {
      setTitleDraft(next)
      changeDoc((d) => {
        d.title = next
      })
    },
    [changeDoc, setTitleDraft],
  )

  const handleContentChange = useCallback(
    (next: string) => {
      changeDoc((d) => {
        d.content = next
      })
    },
    [changeDoc],
  )

  // The chain — worked out in `usePostMedia`, which asks the server where the
  // body breaks and places this post's files on the messages that come back.
  // Which post carries which file is the one thing a body cannot say, so it is
  // the one thing stored: `segment_index` on the attachment row (CON-284),
  // which is what replaced the map this feature used to keep in the tenant
  // key/value store.
  //
  // Nothing writes the chain back. R2 made `content` the thread's canonical
  // body and `thread_segments` the server's arithmetic over it, so the effect
  // that used to keep the two in step here is gone — along with the hazard it
  // carried, of a save landing a chain cut against a body the server had not
  // been told about yet. Saving the body *is* saving the thread now.
  const plan = media.plan

  // The thread written as one in the editor (CON-584): each post numbered
  // down a thread line, off the same plan as the summary, the preview and
  // Checks. A new object only when the server answers or the answer goes
  // stale — which is what makes the editor look the posts up again.
  const lineWords = useMemo(() => threadLineWords(t), [t])
  const line = useMemo(
    () =>
      isSequence
        ? threadLineInput(plan, lineWords, t, {
            stale: media.previewStale,
            locked,
          })
        : null,
    [isSequence, plan, lineWords, t, media.previewStale, locked],
  )
  // The post holding the editor's caret, tinted in the preview; and the post
  // the preview asked the editor to go to. `at` makes a second click on the
  // same post a new request.
  const [currentPost, setCurrentPost] = useState<number | null>(null)
  const [focusPost, setFocusPost] = useState<{
    index: number
    at: number
  } | null>(null)
  const selectPost = useCallback(
    (index: number) => setFocusPost({ index, at: Date.now() }),
    [],
  )
  // A file dropped on a post of the thread lands on that post — see
  // `useThreadDrop` for why an automatic thread is pinned and saved first.
  const dropOnPost = useThreadDrop({
    storedType: doc.platform_post_type,
    changeDoc,
    saveNow,
    policy: media.attachPolicy,
    upload: media.upload,
  })

  // A thread's files follow their post's words, not its number (CON-584): a
  // move, a merge, a post added above, or the undo of any of them renumbers
  // the posts, and each fresh split from the server is when a file is put
  // back on its own post (`threadFiles`). Written only on a post the server
  // holds as a thread — it refuses a `segment_index` on any other — and only
  // once per move, while the optimistic write lands.
  const fileHomes = useRef<FileHomes>(new Map())
  const moving = useRef(new Map<string, number>())
  const freshSplit =
    isSequence &&
    plan.state === 'ready' &&
    !plan.outdated &&
    !media.previewStale
  const canPlace =
    !locked && doc.platform_post_type === SEQUENCE_SLUG && !saving
  const { assignSegment } = media
  useEffect(() => {
    if (!freshSplit) return
    const { moves, homes } = followFiles(plan, fileHomes.current)
    fileHomes.current = homes
    const wanted = new Map(moves.map((m) => [m.id, m.to]))
    for (const id of moving.current.keys()) {
      if (!wanted.has(id)) moving.current.delete(id)
    }
    if (!canPlace) return
    for (const { id, to } of moves) {
      if (moving.current.get(id) === to) continue
      moving.current.set(id, to)
      assignSegment({ attachmentId: id, segmentIndex: to })
    }
  }, [freshSplit, plan, canPlace, assignSegment])

  // A picture dragged from under one post onto another, in the editor's
  // thread line (CON-585) — the one place a file is put on a post, now that
  // the media card's per-tile picker is gone. Moved by hand, so this post is
  // its home from now on. An automatic post becomes a thread first, saved
  // before the move: the server takes a `segment_index` only on a post it
  // holds as one, and placing a file on a post is something only a thread
  // can mean (`useThreadDrop` reasons the same way for a dropped file).
  const moveToPost = useCallback(
    async (attachmentId: string, index: number) => {
      if (locked) return
      const on = plan.posts[index]
      if (!on || on.attachments.some((a) => a.id === attachmentId)) return
      const home = homeOf(plan, index)
      if (doc.platform_post_type !== SEQUENCE_SLUG) {
        changeDoc((d) => {
          d.platform_post_type = SEQUENCE_SLUG
        })
      }
      // Every move waits on the save, not only the one that pinned the type:
      // a second move made while that save is on its way sees `thread` in the
      // cache, and its write could reach the server first and be refused.
      // `saveNow` waits on a save already in flight, and is quick with none.
      if (!(await saveNow())) return
      // An empty home too — a post opening with no words to find it by: it
      // tells `followFiles` the file stays where it is, where the old home
      // would send it back.
      if (home !== null) fileHomes.current.set(attachmentId, home)
      assignSegment({ attachmentId, segmentIndex: index })
    },
    [locked, plan, doc.platform_post_type, changeDoc, saveNow, assignSegment],
  )

  // Appended here rather than inside `evaluatePost`, which is a pure module
  // with no `t` — and this row is new copy, so it belongs in the catalogue
  // (CLAUDE.md) rather than beside that file's legacy English.
  //
  // The post-type row is *replaced* rather than appended to for the same
  // reason. `evaluatePost` is handed the effective slug, so an automatic post
  // that resolved reads as the format it publishes as and needs nothing here;
  // one that did not falls back to the empty slug and would report "Pick a post
  // type", which is the one thing the author did not do wrong. What they need
  // instead is which wall the post hit, and only `lib/postTypeAuto` knows that.
  const autoChecks = useMemo<PostCheck[]>(() => {
    const auto = media.auto
    if (!auto || auto.state === 'resolved') return media.checks
    return media.checks.map((check) =>
      check.id === 'post-type'
        ? {
            ...check,
            label: t('posts.postType.checkLabel'),
            status: auto.state === 'pending' ? 'pending' : 'fail',
            detail:
              auto.state === 'pending'
                ? t('posts.postType.autoPending')
                : t(UNFIT_KEY[auto.reason], { limit: auto.limit ?? 0 }),
          }
        : check,
    )
  }, [media.auto, media.checks, t])

  // Make it a thread: pins the type, which is all it takes — the body already
  // says where the posts break. Never on a submitted post: its content is
  // locked (CON-251), and unscheduling comes first.
  const makeThread = useCallback(() => {
    if (locked) return
    changeDoc((d) => {
      d.platform_post_type = SEQUENCE_SLUG
    })
  }, [changeDoc, locked])

  // Split into a thread (CON-558): a long post on a platform that takes
  // threads, offered above the body and on its failing Length row. The split
  // is the server's; the rewrite is the assistant's, asked in this post's own
  // thread like anything else typed there.
  const splitter = useSplitThread({ post: doc, serverWrite })
  // Post quality's answers to a post in another language than its campaign's.
  const postLanguage = usePostLanguage({ post: doc, serverWrite })
  const offer = splitOffer({
    locked,
    sequence: isSequence,
    storedType: doc.platform_post_type,
    threadAvailable: media.threadAvailable,
    length: media.publishedLength,
    limit: media.maxContentChars,
    preview: media.splitPreview,
    refusedMax: splitter.refusedMax,
  })
  const canSplit = offer?.state === 'split'
  const { split } = splitter
  const send = useAssistantStore((s) => s.send)
  const openRightPanel = useSettingsStore((s) => s.openRightPanel)
  const rewriteAsThread = useCallback(() => {
    openRightPanel('assistant')
    void send(threadId, t('posts.splitThread.instruction'))
  }, [openRightPanel, send, threadId, t])
  // Any other instruction for the post's assistant — Shorten to fit, Rewrite
  // for Telegram.
  const askAssistant = useCallback(
    (instruction: string) => {
      openRightPanel('assistant')
      void send(threadId, instruction)
    },
    [openRightPanel, send, threadId],
  )

  // A published Telegram post's text edited in its chat: a draft of its own,
  // never the document — the document only changes once Telegram has taken
  // the edit, and Cancel leaves it exactly as it was.
  const [liveDraft, setLiveDraft] = useState<string | null>(null)
  const [liveError, setLiveError] = useState<string | null>(null)
  const liveEditing = liveDraft !== null
  // Update reads the editor itself: its debounce would otherwise send the
  // text from half a second ago.
  const liveFlush = useRef<(() => string) | null>(null)
  const liveEdit = useLiveEdit()
  const unpublish = useUnpublishPost()
  const [unpublishOpen, setUnpublishOpen] = useState(false)
  const chat = account.account ? chatName(account.account) : ''
  const botLost = isTelegram && !!account.account?.publish_issue
  const telegramInfo = useTelegramConnectInfo(
    botLost && doc.status === 'failed',
  )
  const telegramBar: TelegramBarActions | undefined =
    isTelegram && doc.status === 'published'
      ? {
          onEdit:
            platformRow(doc.platform_id)?.live_edit_supported &&
            !doc.unpublished_at
              ? () => {
                  setLiveError(null)
                  setLiveDraft(doc.content ?? '')
                }
              : undefined,
          openUrl: doc.published_url || undefined,
          onDelete: () => setUnpublishOpen(true),
          deleteUntil: doc.unpublish_until,
          deleted: !!doc.unpublished_at,
          editing: liveEditing,
          onCancelEdit: () => {
            setLiveDraft(null)
            setLiveError(null)
          },
          onUpdate: () => {
            if (liveDraft === null) return
            const content = liveFlush.current?.() ?? liveDraft
            setLiveError(null)
            liveEdit.mutate(
              { id: doc.id, content },
              {
                onSuccess: () => {
                  setLiveDraft(null)
                  toast.success(t('telegram.live.updated'))
                },
                onError: (err) => setLiveError(liveEditErrorMessage(err, t)),
              },
            )
          },
          updating: liveEdit.isPending,
        }
      : undefined
  const confirmUnpublish = () =>
    unpublish.mutate(doc.id, {
      onSuccess: () => {
        setUnpublishOpen(false)
        toast.success(t('telegram.live.deleted'))
      },
      onError: (err) => {
        setUnpublishOpen(false)
        toast.error(unpublishErrorMessage(err, t))
      },
    })
  // "Post the photos without text": one press, one undo.
  const dropText = () => {
    const before = doc.content ?? ''
    handleContentChange('')
    toast.info(t('telegram.editor.textDropped'), {
      action: {
        label: t('telegram.editor.undo'),
        onClick: () => handleContentChange(before),
      },
    })
  }

  const checks = useMemo<PostCheck[]>(() => {
    if (!isSequence) {
      // The Length row carries the same fix as the offer above the body, so
      // the problem and its one-step answer sit together.
      const lengthFixed = canSplit
        ? autoChecks.map((check) =>
            check.id === 'char-limit' && check.status === 'fail'
              ? {
                  ...check,
                  action: { label: t('posts.splitThread.split'), run: split },
                }
              : check,
          )
        : autoChecks
      // Breaks between posts in a post that is not a thread: the ready gate
      // refuses it (`thread_breaks_in_single_post`, CON-553), so the row says
      // so first, with the one-step fix. Under Auto a broken body resolves to
      // a thread on its own, so this is a pinned single post — or a campaign
      // that offers no thread to resolve to.
      if (!strayBreaks) return lengthFixed
      return [
        ...lengthFixed,
        {
          id: 'thread-breaks',
          label: t('posts.sequence.check.label'),
          status: 'fail',
          detail: t('posts.sequence.check.strayBreaks'),
          problem: { text: t('posts.sequence.check.strayBreaks') },
          action: locked
            ? undefined
            : { label: t('posts.sequence.check.makeThread'), run: makeThread },
        },
      ]
    }
    const tooLong = plan.posts.filter((p) => p.issues.includes('too-long'))
    const overloaded = plan.posts.filter((p) =>
      p.issues.some((i) => i !== 'too-long'),
    )
    const runts = runtPositions(plan)

    // Ordered by what the author has to do about it: the messages that are
    // wrong (too long, or carrying more media than one post may), the chain
    // that is too long to be one, and two states that are not failures at all.
    //
    // Length is among them again, and it is the server's finding rather than
    // this screen's. In manual mode — any body with divider lines in it —
    // `SplitThread` obeys the author's breaks and does not apply the ceiling,
    // so a message over it is reported instead of cut. The splitter this
    // client used to run always cut to fit, which is why this row used to say
    // length could never fail.
    //
    // Before any of that, the plan may have no answer to judge (CON-556): a
    // request that failed is a failure with a retry, and a body or platform
    // with nothing to split waits — never "Checking…" for good. A failure
    // after an earlier answer is the same failure: that answer is about an
    // older body, so judging this one by it could pass a body the server never
    // split.
    const label = t('posts.sequence.check.label')
    const row: PostCheck =
      plan.state === 'error' || plan.outdated
        ? {
            id: 'thread-sequence',
            label,
            status: 'fail',
            detail: t('posts.sequence.splitFailed'),
            problem: { text: t('posts.sequence.splitFailed') },
            action: {
              label: t('posts.sequence.retry'),
              run: media.retryPreview,
            },
          }
        : plan.state === 'empty' || plan.state === 'noPlatform'
          ? {
              id: 'thread-sequence',
              label,
              status: 'pending',
              detail: t(
                plan.state === 'empty'
                  ? 'posts.sequence.splitEmpty'
                  : 'posts.sequence.splitNoPlatform',
              ),
            }
          : plan.pending
            ? {
                id: 'thread-sequence',
                label,
                status: 'pending',
                detail: t('posts.sequence.check.pending'),
              }
            : plan.overflowed
              ? {
                  id: 'thread-sequence',
                  label,
                  status: 'fail',
                  detail: t('posts.sequence.check.overflow', {
                    max: plan.maxPosts ?? 0,
                  }),
                }
              : // Length before media, and separately from it, because the two are
                // different jobs: one is rewriting a message, the other is dragging a
                // file to another one. A single row reading "these posts have a
                // problem" would make the author open each to find out which.
                tooLong.length > 0
                ? {
                    id: 'thread-sequence',
                    label,
                    status: 'fail',
                    // A rule with no positive ceiling can still report length — the
                    // server measured, we just cannot name the number, so the copy
                    // must not read "over 0 characters".
                    detail:
                      plan.charLimit && plan.charLimit > 0
                        ? t('posts.sequence.check.tooLong', {
                            count: tooLong.length,
                            positions: tooLong
                              .map((p) => p.position)
                              .join(', '),
                            limit: plan.charLimit,
                          })
                        : t('posts.sequence.check.tooLongNoLimit', {
                            count: tooLong.length,
                            positions: tooLong
                              .map((p) => p.position)
                              .join(', '),
                          }),
                  }
                : overloaded.length > 0
                  ? {
                      id: 'thread-sequence',
                      label,
                      status: 'fail',
                      detail: t('posts.sequence.check.issues', {
                        count: overloaded.length,
                        positions: overloaded.map((p) => p.position).join(', '),
                      }),
                    }
                  : // Not a failure: a thread of one message is an ordinary post, and
                    // the transition out of draft writes it as one. Saying so here is
                    // what stops the format changing under the author without warning.
                    plan.singular
                    ? // …unless the one message has a divider in it — a stray one,
                      // before or after all the text. No single post publishes it
                      // (`thread_breaks_in_single_post`) and no thread of one does
                      // either, so it is the one singular state that fails.
                      hasThreadBreaks(doc.content)
                      ? {
                          id: 'thread-sequence',
                          label,
                          status: 'fail',
                          detail: t('posts.sequence.check.singularBreaks'),
                        }
                      : {
                          id: 'thread-sequence',
                          label,
                          status: 'pass',
                          detail: media.demotedType
                            ? t('posts.sequence.check.singularAs', {
                                // The platform's label, not the slug — the author has
                                // never seen `text-post` anywhere else on this screen.
                                type: getPostTypeLabel(
                                  platformInfo(doc.platform_id),
                                  media.demotedType,
                                ),
                              })
                            : t('posts.sequence.check.singular'),
                        }
                    : // A warning rather than a refusal: the server takes any non-empty
                      // message, and a two-character one is far more likely a divider
                      // typed a line early than something meant.
                      runts.length > 0
                      ? {
                          id: 'thread-sequence',
                          label,
                          status: 'warn',
                          detail: t('posts.sequence.check.runts', {
                            count: runts.length,
                            positions: runts.join(', '),
                          }),
                        }
                      : {
                          id: 'thread-sequence',
                          label,
                          status: 'pass',
                          detail: t('posts.sequence.postCount', {
                            count: plan.posts.length,
                          }),
                        }

    return [...autoChecks, row]
  }, [
    isSequence,
    autoChecks,
    plan,
    media.demotedType,
    strayBreaks,
    media.retryPreview,
    makeThread,
    canSplit,
    split,
    locked,
    platformInfo,
    doc.platform_id,
    doc.content,
    t,
  ])

  // Last, after the length and media rows it sits beside on the platform's
  // side of the gate: the server refuses an over-limit comment and one on a
  // type that takes none exactly as it refuses an over-long body.
  // A post left outside the campaign's platforms or post types — a removal
  // keeps it, flagged (CON-483). A warning: it still publishes where it is.
  const outside = outsideCampaign(doc, campaignTargets)
  const targetChecks = useMemo<PostCheck[]>(
    () =>
      outside
        ? [
            ...checks,
            {
              id: 'campaign-target',
              label: t('posts.outsideCampaign.check'),
              status: 'warn',
              detail: t(`posts.outsideCampaign.${outside}`),
            },
          ]
        : checks,
    [checks, outside, t],
  )

  // What Telegram adds to the checks: a chat the bot can no longer post to
  // blocks, and two things worth knowing don't — the bot as a group's sender,
  // and Markdown Telegram has no form for. The server says both on its read
  // (`publish_notes`); the body in the editor says them before the next save.
  const telegramChecks = useMemo<PostCheck[]>(() => {
    if (!isTelegram) return []
    const rows: PostCheck[] = []
    if (account.account?.publish_issue && doc.status !== 'published') {
      rows.push({
        id: 'telegram-unreachable',
        label: t('telegram.checks.unreachable'),
        status: 'fail',
        detail: t('telegram.checks.unreachableBody', { chat }),
      })
    }
    const notes = new Set(doc.publish_notes ?? [])
    if (isGroupChat(account.account?.chat_type))
      notes.add('telegram_bot_sender')
    if (/^\s{0,3}(?:#{1,6}\s|[-*+]\s|\d+[.)]\s)/m.test(doc.content ?? ''))
      notes.add('telegram_formatting_downgraded')
    if (notes.has('telegram_bot_sender')) {
      rows.push({
        id: 'telegram-bot-sender',
        label: t('telegram.checks.botSender'),
        status: 'warn',
        detail: t('telegram.checks.botSenderBody', { chat }),
      })
    }
    if (notes.has('telegram_formatting_downgraded')) {
      rows.push({
        id: 'telegram-formatting',
        label: t('telegram.checks.downgraded'),
        status: 'warn',
        detail: t('telegram.checks.downgradedBody'),
      })
    }
    return rows
  }, [
    isTelegram,
    account.account,
    chat,
    doc.status,
    doc.publish_notes,
    doc.content,
    t,
  ])

  const allChecks = useMemo<PostCheck[]>(() => {
    if (!firstComment || firstComment.state === 'unknown')
      return [...targetChecks, ...telegramChecks, ...pinRows]
    const label = t('posts.firstComment.check.label')
    const row: PostCheck =
      firstComment.state === 'unsupported'
        ? {
            id: 'first-comment',
            label,
            status: 'fail',
            detail: t('posts.firstComment.check.unsupported', {
              target: firstCommentTarget,
            }),
          }
        : {
            id: 'first-comment',
            label,
            status: firstComment.state === 'over' ? 'fail' : 'pass',
            detail: t(
              firstComment.state === 'over'
                ? 'posts.firstComment.check.over'
                : 'posts.firstComment.check.within',
              {
                length: formatNumber(firstComment.length),
                limit: formatNumber(firstComment.limit),
                over: formatNumber(firstComment.length - firstComment.limit),
              },
            ),
          }
    return [...targetChecks, ...telegramChecks, row, ...pinRows]
  }, [
    targetChecks,
    telegramChecks,
    pinRows,
    firstComment,
    firstCommentTarget,
    t,
  ])

  const handleDownloadMarkdown = useCallback(
    () => downloadMarkdown(doc.title, doc.content, 'post'),
    [doc.title, doc.content],
  )

  // What a closed tab still says (`PostSideColumn`). Overview warns about
  // what stops the primary move; Checks about the requirements that fail.
  const primaryBlockers = buttons[buttons.length - 1]?.blockers ?? []
  const badges: Partial<Record<PostTab, PostTabBadge>> = {
    overview: {
      warn: primaryBlockers.filter((b) => !READ_OFF_CHECKS.has(b.field)).length,
    },
    checks: {
      warn:
        doc.status === 'published'
          ? 0
          : allChecks.filter((c) => c.status === 'fail' || c.status === 'warn')
              .length,
    },
  }

  return (
    // Fades in rather than appearing whole. The document, the bars and the
    // cards all become ready in the same commit, so without this the screen
    // arrives as one hard cut — from a spinner, or from the post that was here
    // a moment ago. Keyed by post above, so the fade plays on each one.
    <PageContainer variant="fullFlex" className="page-content-motion">
      <UpgradeDialog gate={qualityGate} />
      <div className="flex min-h-0 flex-1">
        {/* The writing column: what gets published, and nothing about it —
            under the post's own bar, level with the side column's tabs. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <PostBar
            campaignId={campaignId}
            postId={doc.id}
            title={titleDraft}
            status={doc.status}
            saving={saving}
            buttons={buttons}
            back={back}
            adapt={doc.status === 'published' ? adaptMenu('bar') : undefined}
            publishStatus={publishStatus}
            // A translation lands the post as it was when it started, so a
            // status changed meanwhile would be put back: wait for it.
            pending={statusBusy || postLanguage.translating}
            onBlocked={flashBlockers}
            onDownloadMarkdown={handleDownloadMarkdown}
            onDeletePost={() => setDeleteOpen(true)}
            telegram={telegramBar}
            language={doc.language}
            campaignLanguage={campaignQuery.data?.language}
            messageItems={
              doc.piece && (
                <MessageMenuItems
                  postId={doc.id}
                  piece={doc.piece}
                  actions={message}
                  onAdaptMany={message.adaptMany}
                />
              )
            }
          />
          {/* An original or an adaptation: its posts, one tab each
              (CON-639). Outside the scroll, so it stays with the bar. */}
          {doc.piece && (
            <AdaptationStrip
              post={doc}
              campaignId={campaignId}
              adapt={adaptMenu('strip')}
            />
          )}
          <ScrollArea
            className="min-h-0 flex-1"
            type="scroll"
            scrollHideDelay={350}
          >
            <div className="flex flex-col gap-3 px-3 pt-4 pb-40 lg:px-6">
              {/* Above everything the lock applies to. */}
              <div className="empty:hidden">
                <PostLockNotice
                  status={doc.status}
                  scheduledAt={doc.scheduled_at}
                />
              </div>
              {/* Why a failed one failed. Never alongside the lock — a failed
                post isn't locked. */}
              <div className="empty:hidden">
                {botLost && doc.status === 'failed' ? (
                  <TelegramFailureNotice
                    chat={chat}
                    bot={
                      telegramInfo.data?.bot_username
                        ? `@${telegramInfo.data.bot_username}`
                        : t('telegram.preview.botName')
                    }
                    onRetry={
                      buttons.length > 0
                        ? () => {
                            const retry = buttons[buttons.length - 1]
                            if (retry.blockers.length > 0)
                              flashBlockers(retry.blockers)
                            else void retry.run()
                          }
                        : undefined
                    }
                    retryDisabled={statusBusy || postLanguage.translating}
                  />
                ) : isPinterest && pinFailureCode(doc) ? (
                  <PinOutcomeNotice
                    post={doc}
                    handle={account.account?.username || undefined}
                    boardName={pinBoard?.name || undefined}
                    actions={{
                      onEditLink: () => setLinkFocus((n) => n + 1),
                      onRetry:
                        buttons.length > 0
                          ? () => {
                              const retry = buttons[buttons.length - 1]
                              if (retry.blockers.length > 0)
                                flashBlockers(retry.blockers)
                              else void retry.run()
                            }
                          : undefined,
                      // A retry is a status change: a translation landing
                      // later would put the post back as it was.
                      retryDisabled: statusBusy || postLanguage.translating,
                      onPickBoard: () => {
                        setTab('overview')
                        setBoardPickerOpen(true)
                      },
                      onAnotherTime: () => {
                        setTab('overview')
                        setAttention(Date.now())
                      },
                      onRewriteTitle: () =>
                        askAssistant(
                          t('pinterest.outcome.rewriteTitleInstruction'),
                        ),
                    }}
                  />
                ) : (
                  <PostFailureNotice post={doc} />
                )}
              </div>
              {isPinterest && doc.status === 'published' && <PinEditingNote />}
              {liveEditing && (
                <div className="flex flex-col gap-2">
                  <LiveEditNotice chat={chat} />
                  {liveError && (
                    <p role="alert" className="text-sm text-destructive">
                      {liveError}
                    </p>
                  )}
                </div>
              )}
              {/* An adaptation behind its original (CON-639). */}
              <BehindOriginalNotice
                post={doc}
                campaignId={campaignId}
                changeDoc={changeDoc}
                saveNow={saveNow}
                catchUpOnNextSave={catchUpOnNextSave}
                catchUpQueued={catchUpQueued}
                onBusy={setCarrying}
              />
              {/* The writing surface: no header — the title is the post's own —
                  but the cards' border and padding, so its edges line up
                  with the Media and First comment cards under it. */}
              <div className="rounded-md border border-border bg-primary p-6">
                <div className="flex flex-col">
                  <div className="mb-4 flex flex-col">
                    {/* The title, and beside it what the thread publishes as
                      (CON-584): the posts are numbered in the editor, so the
                      total and the rule sit with the post's name. */}
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-6">
                      <div className="relative min-w-0 flex-1">
                        {/* Same type as the textarea, or the marks drift off
                      their letters. */}
                        <TitleHighlights
                          title={titleDraft}
                          marks={titleMarks}
                          chosen={highlights.chosen}
                          className="text-4xl font-bold tracking-tight"
                        />
                        <textarea
                          ref={titleRef}
                          value={titleDraft}
                          onChange={(e) => {
                            const next = e.target.value.replace(/\n/g, '')
                            handleTitleChange(next)
                          }}
                          onClick={(e) =>
                            pickTitleHighlight(e.currentTarget.selectionStart)
                          }
                          // No placeholder once locked: "Title" under a published
                          // post reads as a field waiting to be filled in, and
                          // nobody can fill it in. An untitled post that has gone
                          // out simply has no title.
                          placeholder={
                            locked
                              ? undefined
                              : t('posts.editor.titlePlaceholder')
                          }
                          readOnly={
                            locked || splitter.busy || pending || carrying
                          }
                          rows={1}
                          className="relative block resize-none overflow-hidden bg-transparent border-0 outline-none w-full text-4xl font-bold tracking-tight placeholder:text-tertiary-foreground"
                        />
                      </div>
                      {isSequence && (
                        <div className="shrink-0 sm:max-w-[45%] sm:pt-3">
                          <ThreadSummary
                            plan={plan}
                            platform={platformInfo(doc.platform_id)?.name ?? ''}
                            stale={media.previewStale}
                            onRetry={media.retryPreview}
                          />
                        </div>
                      )}
                    </div>
                    {/* Only where the platform publishes a title and caps it —
                      YouTube today. Elsewhere the title is Ogen's own label
                      and a counter on it would be noise. Deliberately not a
                      `maxLength`: silently swallowing keystrokes mid-word is
                      worse than showing how far over the title is. */}
                    <TitleCounter
                      title={titleDraft}
                      limit={media.maxTitleChars}
                    />
                    <AdaptedFrom post={doc} campaignId={campaignId} />
                    {isTelegram && (
                      <p className="mt-1 text-xs text-tertiary-foreground">
                        {t('telegram.editor.titleHint')}
                      </p>
                    )}
                    {isPinterest && (
                      <p className="mt-1 text-xs text-tertiary-foreground">
                        {t('pinterest.editor.titleHint')}
                      </p>
                    )}
                  </div>
                  {/* One editor for every post type, threads included: a thread
                    is the same Markdown body, numbered down a thread line in
                    the editor itself (CON-584). The Explainer teaches how to
                    add a post; the summary beside the title reports what the
                    body actually became. */}
                  {isSequence && (
                    <Explainer id="post-thread-sequence" className="mb-6">
                      {t('posts.sequence.explainer')}
                    </Explainer>
                  )}
                  {offer && (
                    <ThreadSplitOffer
                      offer={offer}
                      platform={platformInfo(doc.platform_id)?.name ?? ''}
                      onSplit={split}
                      onRewrite={rewriteAsThread}
                      splitting={splitter.busy}
                      rewriting={assistantRunning}
                    />
                  )}
                  {isPinterest && (
                    <p className="mb-2 flex items-center justify-between gap-3 border-b border-border pb-2 text-xs text-tertiary-foreground">
                      <span>{t('pinterest.editor.description')}</span>
                      {media.maxContentChars ? (
                        <span
                          className={cn(
                            'tabular-nums',
                            media.publishedLength > media.maxContentChars &&
                              'text-destructive',
                          )}
                        >
                          {formatNumber(media.publishedLength)} /{' '}
                          {formatNumber(media.maxContentChars)}
                        </span>
                      ) : null}
                    </p>
                  )}
                  <PostContentEditor
                    // Remounted on the way in and out of a live edit, so
                    // Cancel lands the document's own text back.
                    key={liveEditing ? 'live' : 'doc'}
                    content={liveDraft ?? doc.content}
                    onContentChange={
                      liveEditing ? setLiveDraft : handleContentChange
                    }
                    // Held still while a status move is out, too: words typed
                    // under it land on a post that may already be locked.
                    // And while a carry-over is being written (CON-639).
                    readOnly={(locked || pending || carrying) && !liveEditing}
                    flushRef={liveFlush}
                    draftRef={liveEditing ? undefined : draftRef}
                    telegram={isTelegram}
                    plain={isPinterest}
                    // A split lands a new body; one typed meanwhile is lost.
                    // Frozen while a live edit is out, too: its success clears
                    // the draft, and anything typed meanwhile would go with it.
                    // A translation lands a new body the same way.
                    busy={
                      assistantRunning ||
                      splitter.busy ||
                      liveEdit.isPending ||
                      postLanguage.translating
                    }
                    highlights={highlights.bodySpans}
                    chosenHighlight={highlights.chosen}
                    onChooseHighlight={pickHighlight}
                    onHighlightStatus={highlights.onBodyStatus}
                    thread={line}
                    focusPost={focusPost}
                    onCurrentPost={setCurrentPost}
                    onDropOnPost={dropOnPost}
                    onDropRefused={() =>
                      toast.warning(t('posts.sequence.line.dropRefused'))
                    }
                    onMoveToPost={moveToPost}
                    mediaAccept={acceptAttribute(media.attachPolicy)}
                  />
                  {isTelegram && !isSequence && (
                    <TelegramCounter
                      length={
                        liveEditing
                          ? measurePublished(liveDraft ?? '', TELEGRAM)
                          : media.publishedLength
                      }
                      limit={media.maxContentChars}
                      caption={media.attachments.length > 0}
                      readOnly={locked}
                      shortening={assistantRunning}
                      onShorten={(limit) =>
                        askAssistant(
                          t('telegram.editor.shortenInstruction', {
                            limit: formatNumber(limit),
                          }),
                        )
                      }
                      onDropText={dropText}
                    />
                  )}
                </div>
              </div>
              {/* Where a pin sends people, on any network that takes the link
                  in a field of its own (CON-591). */}
              {isPinterest && textRules?.destination_link && (
                <LinkCard
                  doc={doc}
                  changeDoc={changeDoc}
                  account={account.account}
                  campaignName={campaignName ?? ''}
                  readOnly={locked}
                  focusRequest={linkFocus}
                />
              )}
              {/* What publishes with the words: the files, then the comment. */}
              <div className="empty:hidden">
                <PostMediaCard
                  post={doc}
                  attachments={media.attachments}
                  pending={media.pending}
                  policy={media.attachPolicy}
                  upload={media.upload}
                  attachFromAssets={media.attachFromAssets}
                  attachedAssetIds={media.attachedAssetIds}
                  remove={media.remove}
                  reorder={media.reorder}
                  describe={(attachmentId, altText) =>
                    media.describe({ attachmentId, altText })
                  }
                  thread={isSequence}
                  pinterest={
                    isPinterest
                      ? {
                          changeDoc,
                          onCrop: setCropping,
                          onDescribe: setDescribing,
                        }
                      : undefined
                  }
                />
              </div>
              {isPinterest && (
                <AiLabelCard
                  doc={doc}
                  changeDoc={changeDoc}
                  readOnly={locked}
                />
              )}
              <div className="empty:hidden">
                <PostFirstCommentCard
                  post={doc}
                  changeDoc={changeDoc}
                  limit={media.maxFirstCommentChars}
                  target={firstCommentTarget}
                  locked={locked}
                />
              </div>
              {/* A planned post's next step, and where any post came from
                (CON-449). Both render nothing for a post they don't apply to. */}
              <div className="empty:hidden">
                <PlannedPostPanel post={doc} />
              </div>
              <div className="empty:hidden">
                <BuiltFromIdeas postId={doc.id} />
              </div>
              {/* For a published post this is the reason the screen was opened.
                `empty:hidden` because most of its states render nothing. */}
              <div className="flex flex-col gap-3 empty:hidden">
                <PostPerformanceSection
                  result={performance}
                  across={
                    <AcrossPlatformsCard post={doc} campaignId={campaignId} />
                  }
                  onAddPostLink={() => setPublishedUrlOpen(true)}
                  noStats={
                    platformRow(doc.platform_id)?.analytics_supported === false
                      ? { openUrl: doc.published_url || undefined }
                      : undefined
                  }
                />
              </div>
            </div>
          </ScrollArea>
        </div>

        <PostSideColumn badges={badges}>
          {tab === 'overview' && (
            <PostOverviewTab
              doc={doc}
              changeDoc={changeDoc}
              cancelling={cancelling}
              attention={attention}
              publishMethod={effectivePublishMethod}
              onPublishMethodChange={setPublishMethod}
              onAddPostLink={() => setPublishedUrlOpen(true)}
              resolvedPostType={media.postType}
              checks={allChecks}
              assessment={assessment}
              qualityUnavailable={quality.unavailable}
              assessing={assessing || !!quality.autoAssessing}
              exhausted={quality.exhausted}
              onAssess={runAssessment}
              notes={notes.notes}
              onOpenTab={setTab}
              onAskAssistant={askAssistant}
              boardPickerOpen={boardPickerOpen}
              onBoardPickerOpenChange={setBoardPickerOpen}
              adaptations={
                <AdaptationsSection
                  post={doc}
                  campaignId={campaignId}
                  actions={message}
                  onAdapt={message.adaptMany}
                  onLink={message.linkPosts}
                />
              }
              pinsForLink={
                isPinterest && linkPins.length > 1 ? (
                  <PinsForLink
                    doc={doc}
                    pins={linkPins}
                    spacedTo={spacedTo}
                    onAnother={
                      duplicating || preparingCopy
                        ? undefined
                        : async () => {
                            // The copy is made from the stored post, so the
                            // words typed a moment ago are saved first.
                            setPreparingCopy(true)
                            // The editor holds the last keystrokes for half
                            // a second; hand them over before saving.
                            liveFlush.current?.()
                            const saved = await saveNow()
                            setPreparingCopy(false)
                            if (!saved) return
                            runDuplicate(doc, {
                              platformId: doc.platform_id,
                              postType:
                                doc.platform_post_type || media.postType,
                              splits: false,
                              accountId: doc.social_account_id || undefined,
                            })
                          }
                    }
                    onSpaceOut={(iso) => {
                      changeDoc((d) => {
                        d.scheduled_at = iso
                      })
                      toast.success(
                        t('pinterest.pins.spaced', {
                          title: doc.title || t('posts.editor.untitled'),
                          date: formatDate(iso, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          }),
                        }),
                      )
                    }}
                  />
                ) : undefined
              }
            />
          )}
          {tab === 'preview' && (
            /* Attachments come from the same `usePostMedia` the media card
               uses — their presigned URLs expire, and one owner keeps one
               refresh timer. */
            <PostPreviewPanel
              doc={liveDraft === null ? doc : { ...doc, content: liveDraft }}
              postType={media.postType}
              attachments={media.attachments}
              sequence={
                isSequence
                  ? plan
                  : media.postType === SEQUENCE_SLUG && !media.ready
                    ? LOADING_THREAD
                    : undefined
              }
              onRetry={media.retryPreview}
              currentPost={line ? currentPost : null}
              onSelectPost={line ? selectPost : undefined}
              pinterest={
                isPinterest
                  ? {
                      boardName: pinBoard?.name,
                      link: doc.cta_url,
                      coverFrame: coverFrameOf(doc, media.attachments),
                    }
                  : undefined
              }
            />
          )}
          {tab === 'checks' && (
            <PostChecksTab
              checks={allChecks}
              status={doc.status}
              assessment={assessment}
              previousAssessment={quality.previous}
              qualityUnavailable={quality.unavailable}
              assessing={assessing || !!quality.autoAssessing}
              exhausted={quality.exhausted}
              onAssess={runAssessment}
              onOpenQuality={openQuality}
            />
          )}
          {tab === 'quality' && (
            <PostQualityPanelView
              assessment={assessment}
              previous={quality.previous}
              // The platform the stored score was taken against, which is not
              // always the one the editor shows now: the score keeps
              // describing the channel it read.
              platformName={
                assessment
                  ? (platformInfo(assessment.platform_id)?.name ?? null)
                  : null
              }
              loading={quality.loading}
              unavailable={quality.unavailable}
              loadError={quality.loadError}
              onReload={quality.reload}
              onAssess={runAssessment}
              assessing={assessing}
              autoAssessing={quality.autoAssessing}
              steps={quality.steps}
              cached={quality.cached}
              assessError={quality.assessError}
              exhausted={quality.exhausted}
              locked={locked}
              language={{
                onTranslate: (language: string) => {
                  // The editor holds the last keystrokes for half a second;
                  // hand them over so the translation starts from them.
                  liveFlush.current?.()
                  postLanguage.translate(language)
                },
                onKeep: postLanguage.keep,
                // Not while another write to the body or the status is out:
                // the translation would start from, or land over, a post that
                // is about to change — and a split in flight would drop it.
                busy:
                  postLanguage.busy ||
                  splitter.busy ||
                  statusBusy ||
                  assistantRunning ||
                  liveEdit.isPending,
              }}
              highlight={
                highlights.active
                  ? {
                      statuses: highlights.statuses,
                      chosen: highlights.chosen,
                      onToggle: highlights.toggle,
                      reveal: highlights.reveal,
                    }
                  : undefined
              }
            />
          )}
          {tab === 'sources' && (
            <div className="h-full overflow-y-auto">
              <PostSourcesCard
                post={doc}
                changeDoc={changeDoc}
                className="px-3 pt-4 pb-6 lg:px-6"
              />
            </div>
          )}
          {tab === 'notes' && (
            <div className="h-full overflow-y-auto">
              <PostNotesCard
                notes={notes.notes}
                loading={notes.loading}
                error={notes.error !== null}
                onAdd={notes.add}
                onSave={saveNote}
                onDelete={notes.remove}
                className="px-3 pt-4 pb-6 lg:px-6"
              />
            </div>
          )}
          {tab === 'history' && (
            /* The live document, so the list can tell whether the newest
               snapshot still *is* the post's text or has been edited past.
               Its writes still go through the server's stored copy, flushing
               the autosave first. */
            <PostVersionsPanel doc={doc} />
          )}
        </PostSideColumn>
      </div>
      <DeletePostDialog
        post={doc}
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
      />
      {message.dialogs}
      {cropping && (
        <CropDialog
          postId={doc.id}
          attachment={cropping}
          onClose={() => setCropping(null)}
        />
      )}
      {describing && (
        <AltTextDialog
          attachment={describing}
          limit={Math.min(
            media.attachPolicy.altTextMax ?? MAX_ALT_TEXT_CHARS,
            MAX_ALT_TEXT_CHARS,
          )}
          readOnly={locked}
          onSave={(altText) =>
            media.describe({ attachmentId: describing.id, altText })
          }
          onClose={() => setDescribing(null)}
        />
      )}
      {pinDuplicate &&
        (() => {
          const pinView = catalogViews.find(
            (v) => v.platform.id === pinDuplicate.platformId,
          )
          return pinView ? (
            <DuplicateToPinterestDialog
              source={doc}
              sourcePlatform={platformInfo(doc.platform_id)?.name ?? ''}
              attachments={media.attachments}
              view={pinView}
              campaign={pinCampaign}
              running={duplicating}
              adapt={pinDuplicate.link}
              initialAccountId={pinDuplicate.accountId}
              onClose={() => setPinDuplicate(null)}
              onRun={(accountId, postType) => {
                setPinDuplicate(null)
                runDuplicate(
                  doc,
                  {
                    platformId: pinView.platform.id,
                    postType,
                    splits: false,
                    accountId,
                  },
                  { link: !!pinDuplicate.link },
                )
              }}
            />
          ) : null
        })()}
      {isTelegram && (
        <DeleteFromTelegramDialog
          open={unpublishOpen}
          chat={chat}
          until={doc.unpublish_until}
          pending={unpublish.isPending}
          onClose={() => setUnpublishOpen(false)}
          onConfirm={confirmUnpublish}
        />
      )}
      <PublishedUrlDialog
        post={doc}
        isOpen={publishedUrlOpen}
        onClose={() => setPublishedUrlOpen(false)}
        verifyExternal={verifyExternal}
        // One call for both states. On a post still waiting to be published
        // this is the unverified publish it always was, now carrying the link;
        // on one already published the status is what it already is, so the
        // same PUT is a plain write of `published_url` and nothing else moves.
        // The server allows it: CON-251's lock covers the fields that would
        // diverge from what went out, and the permalink is deliberately not
        // one of them — recording a link is a post-publish act.
        //
        // Through `transitionResolved` rather than `transitionStatus` because
        // the first of those two states is an edge out of drafting like any
        // other: an automatic post reaching `published` here still has to
        // write its slug down, and the PUT would be refused without it. On a
        // post that is already published the pin is a no-op — it resolved on
        // the way in.
        saveUnverified={(url) =>
          transitionResolved(
            'published',
            url ? { published_url: url } : undefined,
          )
        }
      />
    </PageContainer>
  )
}

/** A Video Pin's chosen cover frame, for the preview to draw. */
function coverFrameOf(
  doc: Post,
  attachments: PostAttachmentWithValidation[],
): { src: string; ms: number } | undefined {
  const ms = doc.platform_options?.pinterest?.cover_key_frame_ms
  const video = attachments.find((a) => a.mime_type.startsWith('video/'))
  return ms !== undefined && video?.presigned_url
    ? { src: video.presigned_url, ms }
    : undefined
}

/**
 * The title's character count against the platform's cap (CON-160).
 *
 * Renders nothing when the platform sets no title limit — five of the six do
 * — and nothing while the platform row is still loading, so it never flashes
 * a cap it is about to correct.
 */
function TitleCounter({
  title,
  limit,
}: {
  title: string
  limit: number | null | undefined
}) {
  // Counted after this exit: five of the six platforms have no title cap, and
  // a counter that renders nothing should cost nothing per keystroke.
  if (!limit) return null
  const length = charCount(title.trim())
  const over = length > limit
  return (
    <span
      className={cn(
        'self-end text-xs tabular-nums',
        over ? 'text-destructive' : 'text-tertiary-foreground',
      )}
    >
      {length} / {limit}
    </span>
  )
}
