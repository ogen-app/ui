import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { PageContainer } from '@/components/page-primitives/PageContainer'
import { PageLoader } from '@/components/page-primitives/PageLoader'
import { PageError } from '@/components/page-primitives/PageError'
import { AssetAudioView } from '@/components/content/AssetAudioView'
import { AssetEditor } from '@/components/content/AssetEditor'
import { AssetExtractedView } from '@/components/content/AssetExtractedView'
import { AssetImageView } from '@/components/content/AssetImageView'
import { DeleteAssetDialog } from '@/components/content/DeleteAssetDialog'
import { ScrapeState } from '@/components/content/ScrapeState'
import { UnsupportedAsset } from '@/components/content/UnsupportedAsset'
import {
  assetKey,
  useAsset,
  useCreateUrlAsset,
  useUpdateAsset,
} from '@/hooks/useContent'
import { useCampaign } from '@/hooks/useCampaigns'
import { downloadMarkdown } from '@/lib/downloadMarkdown'
import { assetScreen } from '@/lib/assetKind'
import { queueAssetSave } from '@/lib/assetSaves'
import { isTerminalStatus } from '@/lib/assetStatus'
import { readPageErrorMessage } from '@/lib/scrapeErrors'
import { toast } from '@/stores/toastStore'
import { threadIdFor, useAssistantStore } from '@/stores/assistantStore'
import type { Asset, UpdateAssetPayload } from '@/types/content'
import { awaiting } from '@/lib/fetched'
import { AssetPage } from '@/components/content/asset-page/AssetPage'
import { AssetBar } from '@/components/content/asset-page/AssetBar'
import { readableTitle } from '@/lib/assetAnalysis'

type Props = {
  assetId: string
  /**
   * The campaign this document was opened from, or null when it was opened in
   * the workspace bank. It decides three things: where the back caret goes,
   * whether deleting also detaches, and which assistant thread the rail shows.
   */
  campaignId: string | null
  /**
   * `?lens=` — which reading the Insights tab opens on (CON-366), and how to
   * change it.
   */
  lens?: string
  onLensChange?: (lens: string) => void
  /** `?at=` — a place an idea cites, gone to once (CON-388). */
  at?: string
  onPlaceReached?: () => void
}

/**
 * A document, open for writing.
 *
 * Its own bar across the top — carrying the picker for which reading the
 * cards show — then the reading and the document as cards in one column, with what is known about it in a side column (`AssetPage`).
 *
 * A document scraped from a web page (CON-222) shows its progress here instead
 * of its body until it has one — see `ScrapeState`. Everything else about the
 * screen is the same: once the text exists, a read page is a document like any
 * other, editable and autosaving.
 *
 * Which screen an asset gets is `assetScreen`'s answer, and the editor is one
 * named answer rather than the fallback: only a note, a Markdown upload or a
 * scraped page reaches it. A PDF or an office document shows its extracted
 * text read-only (`AssetExtractedView`, CON-312), an image and a recording
 * have screens of their own, and a type this build predates gets
 * `UnsupportedAsset`. That ordering is the whole of CON-16 R32: the previous
 * arrangement mounted an autosaving editor on whatever arrived, so the first
 * type the server added that wasn't a document would have been quietly
 * overwritten by anyone who opened it.
 *
 * What it does *not* borrow is the post's black button. A post has one
 * because it has somewhere to go — draft, scheduled, published. A document
 * has no such move: it saves as you type, so its bar (`AssetBar`) ends in
 * handing back the file, when there is one, rather than a commit.
 */
export function AssetDocument({
  assetId,
  campaignId,
  lens,
  onLensChange = () => {},
  at,
  onPlaceReached,
}: Props) {
  const { t } = useTranslation()
  const { data: campaign } = useCampaign(campaignId ?? '')
  const query = useAsset(assetId)
  const { data: asset, isError } = query
  const updateAsset = useUpdateAsset()
  const rescrape = useCreateUrlAsset()
  const [title, setTitle] = useState<string | null>(null)
  const editVersionRef = useRef(0)
  const [editVersion, setEditVersion] = useState(0)
  const [savedVersion, setSavedVersion] = useState(0)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const isDirty = editVersion !== savedVersion

  /*
   * The assistant this page answers to is the campaign's (CON-112).
   *
   * The campaign's copy of this route escapes the campaign layout — that is
   * what the trailing `_` buys — so nothing has registered a thread by the time
   * it renders, and the rail would still be pointing at whatever subject the
   * user came from. A post opens its own thread here for the same reason; a
   * document has none of its own, and the campaign it belongs to is the subject
   * an assistant turn about it would be about anyway.
   *
   * Opened from the workspace bank it belongs to no campaign, so it is the
   * workspace thread's like every other workspace-level screen — bound by
   * `useWorkspaceThread` in the authenticated layout, not here.
   */
  const openThread = useAssistantStore((s) => s.openThread)
  const renameThread = useAssistantStore((s) => s.renameThread)
  const threadId = campaignId
    ? threadIdFor({ kind: 'campaign', campaignId })
    : null
  const campaignName = campaign?.name
  useEffect(() => {
    if (!campaignId) return
    openThread({ kind: 'campaign', campaignId }, '', '')
    // Only on arrival — the name is tracked separately, so renaming the
    // campaign can't yank the panel away from a thread being read.
  }, [openThread, campaignId])
  useEffect(() => {
    if (threadId && campaignName !== undefined)
      renameThread(threadId, campaignName.trim(), campaignName.trim())
  }, [renameThread, threadId, campaignName])

  const markDirty = useCallback(() => {
    editVersionRef.current += 1
    setEditVersion(editVersionRef.current)
  }, [])

  /*
   * One document, one save at a time — and only the fields this screen edits.
   *
   * The PUT is presence-aware (CON-279), so a payload that names the title and
   * the body leaves the asset's tags and alt text exactly as they are. It used
   * to name all four, because omitting one erased it; that made every save
   * carry this screen's copy of two fields it cannot show, and a save here
   * would put back the tags a bulk re-tag had just changed.
   *
   * Each save must still carry the *latest* of what it does send, not whatever
   * the server copy held when the handler was created: a body edit followed by
   * a title edit inside the debounce window used to save the new body and then
   * overwrite it with the old one. `draftRef` is the fields as edited here
   * (null = untouched, fall back to the server's), and the chain sends the
   * saves strictly in order so an older payload can never land after a newer
   * one.
   */
  const draftRef = useRef<{ title: string | null; content: string | null }>({
    title: null,
    content: null,
  })
  const qc = useQueryClient()
  const { mutateAsync: saveAsset } = updateAsset

  const enqueueSave = useCallback(
    (
      overrides: Partial<UpdateAssetPayload>,
      // Whether this save answers for the edits made so far. A save that
      // isn't an edit's — the ideas switch — may run inside the title's
      // debounce, before the title typed is in the draft, so it must not
      // mark the header saved.
      { acknowledges = true }: { acknowledges?: boolean } = {},
    ): Promise<unknown> => {
      if (!asset) return Promise.resolve()
      const v = acknowledges ? editVersionRef.current : null
      // `content` only once this screen has edited it. The PUT keeps the
      // stored value when it is left out (CON-312), and on a PDF, DOC or
      // recording a *different* one is refused — so a rename there is a
      // title and nothing else.
      const draftContent = draftRef.current.content
      const payload: UpdateAssetPayload = {
        title: draftRef.current.title ?? asset.title,
        ...(draftContent !== null && { content: draftContent }),
        ...overrides,
      }
      // Into the cache as it is sent, not once it is saved: left and come
      // back to before the save is in, the page would open on the old text.
      const { title: sentTitle, content: sentContent } = payload
      void qc.cancelQueries({ queryKey: assetKey(assetId), exact: true })
      qc.setQueryData<Asset>(
        assetKey(assetId),
        (held) =>
          held && {
            ...held,
            ...(sentTitle !== undefined && { title: sentTitle }),
            ...(sentContent !== undefined && { content: sentContent }),
          },
      )
      return queueAssetSave(assetId, () =>
        saveAsset({ id: assetId, payload }).then(
          () => {
            if (v !== null) setSavedVersion(v)
          },
          () => {
            // Toasted by the mutation cache; the chain must survive so the
            // next edit still saves. `savedVersion` stays behind — the header
            // keeps saying unsaved, which is the truth.
          },
        ),
      )
    },
    [asset, assetId, qc, saveAsset],
  )

  /*
   * The asset's ideas switch (CON-539). Through the same chain as the title
   * and the body, so its PUT carries the title being typed, not the one the
   * page loaded with; the switch holds still until it has landed.
   */
  const [switchingIdeas, setSwitchingIdeas] = useState(false)
  const handleIdeasOffChange = useCallback(
    (ideasOff: boolean) => {
      setSwitchingIdeas(true)
      void enqueueSave(
        { ideas_off: ideasOff },
        { acknowledges: false },
      ).finally(() => setSwitchingIdeas(false))
    },
    [enqueueSave],
  )

  const handleTitleChange = useCallback(
    (nextTitle: string) => {
      setTitle(nextTitle)
      if (!asset) return
      draftRef.current.title = nextTitle
      enqueueSave({ title: nextTitle })
    },
    [asset, enqueueSave],
  )

  // The body as it stands in the editor, kept before its debounce runs: a
  // download, or a save of another field, takes what is on screen.
  const handleContentEdited = useCallback(
    (content: string) => {
      draftRef.current.content = content
      markDirty()
    },
    [markDirty],
  )

  const handleContentChange = useCallback(
    (content: string) => {
      if (!asset) return
      draftRef.current.content = content
      enqueueSave({ content })
    },
    [asset, enqueueSave],
  )

  /**
   * Read the source again.
   *
   * The same endpoint that created it: submitting a URL this workspace already
   * has refreshes that asset in place rather than making a second one, so
   * there is no separate refresh route to call. The status drops back to
   * `pending`, which puts `ScrapeState` back on screen.
   */
  const sourceUrl = asset?.source_url ?? null
  const handleRefreshSource = useCallback(() => {
    if (!sourceUrl) return
    rescrape.mutate(sourceUrl, {
      onSuccess: () => {
        toast.info(t('assetInsights.bar.rereading'), {
          description: t('assetInsights.bar.rereadingBody'),
        })
      },
      onError: (err) =>
        toast.error(t('assetInsights.bar.rereadFailed'), {
          description: readPageErrorMessage(t, err),
        }),
    })
  }, [sourceUrl, rescrape, t])

  const handleDownloadMarkdown = useCallback(() => {
    if (!asset) return
    downloadMarkdown(
      title ?? asset.title,
      draftRef.current.content ?? asset.content,
    )
  }, [asset, title])

  // A page the worker hasn't finished with has no body to edit, and a failed one
  // never will — both stand in for the editor rather than sitting above it. The
  // URL doubles as the condition so the panel can be handed one that exists.
  const readingFrom =
    asset?.type === 'URL' &&
    sourceUrl !== null &&
    (!isTerminalStatus(asset.status) || asset.status === 'failed')
      ? sourceUrl
      : null
  // Reading the page again replaces its body, so the one edited here is no
  // longer what the editor will show, nor what a later save may send.
  useEffect(() => {
    if (readingFrom !== null) draftRef.current.content = null
  }, [readingFrom])

  // `awaiting`, not `isLoading` — see `lib/fetched`. Without it a read
  // paused mid-retry falls through to "Document not found", which is a
  // different and worse answer than "still reading".
  if (awaiting(query)) {
    return (
      <PageContainer>
        <PageLoader />
      </PageContainer>
    )
  }

  if (isError || !asset) {
    return (
      <PageContainer>
        <PageError header={t('assetInsights.notFound')} />
      </PageContainer>
    )
  }

  // Which screen, asked before the editor is reached rather than after:
  // falling through to it is what writes an empty body over an asset whose
  // `content` was never a document (CON-16 R32). It also decides the Markdown
  // download, which is the editor's `content` under another name — on the
  // other screens that field is a placeholder, a description or a transcript.
  const screen = assetScreen(asset)
  const editable = screen === 'editor'

  /*
   * The asset's own screen, the page's content column under its title
   * (CON-366); the title is the page's, so none of these draws one.
   */
  const source =
    readingFrom !== null ? (
      <ScrapeState
        sourceUrl={readingFrom}
        failed={asset.status === 'failed'}
        onRetry={handleRefreshSource}
        retrying={rescrape.isPending}
      />
    ) : screen === 'image' ? (
      <AssetImageView
        asset={asset}
        onChange={enqueueSave}
        onDirty={markDirty}
      />
    ) : screen === 'extracted' ? (
      <AssetExtractedView asset={asset} />
    ) : screen === 'audio' ? (
      <AssetAudioView asset={asset} />
    ) : screen !== 'editor' ? (
      <UnsupportedAsset />
    ) : (
      <AssetEditor
        initialContent={asset.content}
        onContentChange={handleContentChange}
        onDirty={handleContentEdited}
      />
    )

  return (
    <PageContainer variant="fullFlex" className="page-content-motion">
      <AssetPage
        asset={asset}
        campaignId={campaignId}
        lens={lens}
        onLensChange={onLensChange}
        at={at}
        onPlaceReached={onPlaceReached}
        bar={(lens) => (
          <AssetBar
            campaignId={campaignId}
            lens={lens}
            title={title ?? readableTitle(asset.title)}
            saving={isDirty}
            file={
              asset.file?.url
                ? { url: asset.file.url, name: asset.file.original_name }
                : null
            }
            onRefreshSource={sourceUrl ? handleRefreshSource : undefined}
            onDownloadMarkdown={editable ? handleDownloadMarkdown : undefined}
            onDelete={() => setDeleteOpen(true)}
          />
        )}
        source={source}
        onTitleChange={handleTitleChange}
        onDirty={markDirty}
        onIdeasOffChange={handleIdeasOffChange}
        switchingIdeas={switchingIdeas}
      />

      <DeleteAssetDialog
        asset={asset}
        campaignId={campaignId}
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
      />
    </PageContainer>
  )
}
