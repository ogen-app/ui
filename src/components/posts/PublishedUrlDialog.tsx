import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ModalContainer } from '@/components/ui/modal'
import type {
  TransitionStatusResult,
  VerifyExternalResult,
} from '@/hooks/usePost'
import { toast } from '@/stores/toastStore'
import type { Post } from '@/types/posts'

type Props = {
  post: Post
  isOpen: boolean
  onClose: () => void
  verifyExternal: (url: string) => Promise<VerifyExternalResult>
  /**
   * The way out when Zernio cannot confirm the link — a plain status PUT that
   * records whatever the user typed, unverified, and publishes.
   *
   * It takes the URL rather than nothing (CON-165). The old signature threw
   * the field away, which meant the one case this path exists for — a platform
   * Zernio has no listing API for, LinkedIn personal accounts being the whole
   * reason it exists — published with the permalink sitting in an input box
   * that was about to be unmounted. The user had the link in their hand and we
   * discarded it; there is no second chance at it, and a post with no
   * `published_url` and no `publisher_post_id` is invisible to analytics
   * forever.
   *
   * An empty string is a real answer: it means *I genuinely don't have it*,
   * which is what the button said originally and is still allowed.
   */
  saveUnverified?: (url: string) => Promise<TransitionStatusResult>
}

/** What the dialog is currently showing. */
type Stage =
  { kind: 'input' } | { kind: 'notFound' } | { kind: 'error'; message: string }

/**
 * Loose on purpose. The platforms accept a wide spread of URL shapes
 * (`youtu.be/…`, `vm.tiktok.com/…`, `instagram.com/reel/…`) and Zernio does
 * the real resolution — anything stricter here would reject links the server
 * would have matched. All this catches is "that isn't a link at all".
 */
function looksLikeUrl(value: string): boolean {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Asks for the URL a post was published at, and hands it to the server to
 * match against the platform (CON-149).
 *
 * This is not a form that records a link for later — it is how a manual
 * publish completes. The server looks the URL up through Zernio, and only a
 * post that really exists there flips to `published` with its analytics
 * linkage attached. Publishing without the link stays possible (`saveUnverified`)
 * because Zernio cannot verify every platform — LinkedIn personal accounts
 * have no listing API at all — and a user who genuinely posted should never
 * be stuck behind a field they can't fill.
 */
export function PublishedUrlDialog({
  post,
  isOpen,
  onClose,
  verifyExternal,
  saveUnverified,
}: Props) {
  const { t } = useTranslation()
  const [url, setUrl] = useState('')
  const [stage, setStage] = useState<Stage>({ kind: 'input' })
  const [verifying, setVerifying] = useState(false)
  const [skipping, setSkipping] = useState(false)

  // What was typed when a refusal the page explained closed the dialog. The
  // server saved none of it, and the link is the one thing here nobody asks
  // for again — so the next opening, after the post is fixed, starts from it.
  const kept = useRef<string | null>(null)

  // Reopening is a fresh attempt: a stale "we couldn't find that post" from
  // last time would read as a verdict on the URL not yet typed.
  useEffect(() => {
    if (!isOpen) return
    setUrl(kept.current ?? '')
    kept.current = null
    setStage({ kind: 'input' })
    setVerifying(false)
    setSkipping(false)
  }, [isOpen])

  // An already-published post is here to fill in a link it never got, not to
  // publish — the wording and the way out both change.
  const alreadyPublished = post.status === 'published'
  const platformName = post.platform?.name?.trim()
  const busy = verifying || skipping
  const canSubmit = looksLikeUrl(url) && !busy

  const handleVerify = async () => {
    if (!canSubmit) return
    setVerifying(true)
    setStage({ kind: 'input' })
    const result = await verifyExternal(url.trim())
    setVerifying(false)
    if (result.ok) {
      toast.success(
        alreadyPublished
          ? t('posts.publishedLink.added')
          : t('posts.publishedLink.published'),
      )
      onClose()
      return
    }
    setStage(
      result.reason === 'not_found'
        ? { kind: 'notFound' }
        : { kind: 'error', message: result.error },
    )
  }

  // What the user typed, if it is a link at all. A half-typed string is not
  // worth storing as a permalink — the field stays on screen either way, so
  // nothing is lost by ignoring it — but anything that parses goes through
  // unverified, because Zernio failing to find a post is not evidence the link
  // is wrong.
  const typedUrl = looksLikeUrl(url) ? url.trim() : ''

  const handleSkip = async () => {
    if (!saveUnverified) {
      onClose()
      return
    }
    setSkipping(true)
    const result = await saveUnverified(typedUrl)
    setSkipping(false)
    // The page has already said why, and opened the Checks tab where the fix
    // is (`thread_breaks_in_single_post`); a second toast over a dialog left
    // open would hide it.
    if (!result.ok && result.handled) {
      kept.current = url
      onClose()
      return
    }
    if (result.ok) {
      toast.success(
        alreadyPublished
          ? t('posts.publishedLink.saved')
          : typedUrl
            ? t('posts.publishedLink.publishedUnverified')
            : t('posts.publishedLink.published'),
      )
      onClose()
      return
    }
    toast.error(
      alreadyPublished
        ? t('posts.publishedLink.saveFailed')
        : t('posts.publishedLink.publishFailed'),
      { description: result.error },
    )
  }

  return (
    <ModalContainer
      isOpen={isOpen}
      onClose={busy ? () => {} : onClose}
      title={
        alreadyPublished
          ? t('posts.publishedLink.addTitle')
          : t('posts.publishedLink.title')
      }
      size="small"
      closeOnBackdropClick={!busy}
      closeOnEscape={!busy}
    >
      <form
        noValidate
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          void handleVerify()
        }}
        className="flex flex-col gap-4"
      >
        <p className="text-sm text-secondary-foreground">
          {platformName
            ? t(
                alreadyPublished
                  ? 'posts.publishedLink.addBody'
                  : 'posts.publishedLink.body',
                { platform: platformName },
              )
            : t(
                alreadyPublished
                  ? 'posts.publishedLink.addBodyUnnamed'
                  : 'posts.publishedLink.bodyUnnamed',
              )}
        </p>

        <div className="flex flex-col gap-2">
          <Label htmlFor="published-url">
            {t('posts.publishedLink.field')}
          </Label>
          <Input
            id="published-url"
            name="published-url"
            type="url"
            inputMode="url"
            autoFocus
            placeholder="https://…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={busy}
            aria-invalid={stage.kind !== 'input' || undefined}
            aria-describedby={
              stage.kind === 'input' ? undefined : 'published-url-problem'
            }
          />
          {/*
            Both problems are answered in place, with the field still filled
            in: a mistyped link is the likeliest cause of either, and a toast
            would take the explanation away from the thing that needs fixing.
          */}
          {stage.kind === 'notFound' && (
            <p id="published-url-problem" className="text-sm text-destructive">
              {platformName
                ? t('posts.publishedLink.notFound', { platform: platformName })
                : t('posts.publishedLink.notFoundUnnamed')}
            </p>
          )}
          {stage.kind === 'error' && (
            <p id="published-url-problem" className="text-sm text-destructive">
              {stage.message}
            </p>
          )}
        </div>

        {/*
          The ghost slot is one control that changes what it says, because it
          changes what it does. With nothing typed it is the escape hatch it
          always was — leave without a link, publishing anyway where there is
          something to publish. With a link typed it is the *other* way to
          finish: record what the user has without asking Zernio to agree,
          which is the only route for a platform Zernio cannot read at all.

          Offering it on an already-published post is new (CON-165). That
          screen previously had a single verify button and a cancel, so a link
          Zernio would not match could not be saved at all — on exactly the
          posts whose link we most need, since they are the ones with no
          publisher linkage to fall back on.
        */}
        <div className="flex justify-end gap-2">
          {alreadyPublished && !typedUrl ? (
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={busy}
            >
              {t('common.cancel')}
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleSkip()}
              disabled={verifying}
              loading={skipping}
            >
              {typedUrl
                ? alreadyPublished
                  ? t('posts.publishedLink.saveUnchecked')
                  : t('posts.publishedLink.publishUnchecked')
                : t('posts.publishedLink.noLink')}
            </Button>
          )}
          <Button type="submit" disabled={!canSubmit} loading={verifying}>
            {alreadyPublished
              ? t('posts.publishedLink.addLink')
              : t('posts.publishedLink.confirm')}
          </Button>
        </div>
      </form>
    </ModalContainer>
  )
}
