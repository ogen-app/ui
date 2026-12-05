import { ScissorsIcon } from '@phosphor-icons/react'
import { Trans, useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { counted, formatNumber } from '@/lib/intl'
import type { SplitOffer } from '@/lib/threadSplit'

type Props = {
  offer: SplitOffer
  /** The platform's name, as the post's settings show it. */
  platform: string
  onSplit: () => void
  onRewrite: () => void
  splitting: boolean
  /** The assistant is already working on this post. */
  rewriting: boolean
}

/**
 * The offer above a long post on X or Threads (CON-558): turn it into a
 * thread, keeping every word, or have the assistant rewrite it as one.
 *
 * Above the body rather than under it, because it is about the whole of it —
 * typically a Facebook or LinkedIn post duplicated onto a network that takes a
 * fifth of its length. The figures are the server's: the count of posts is
 * what the thread preview splits this body into, which is the split the button
 * makes.
 *
 * Over the thread's cap there is no split to offer, so the button stays — for
 * the reason beside it — and the rewrite is the way on, and so the primary.
 */
export function ThreadSplitOffer({
  offer,
  platform,
  onSplit,
  onRewrite,
  splitting,
  rewriting,
}: Props) {
  const { t } = useTranslation()
  const tooLong = offer.state === 'rewriteOnly'
  const busy = splitting || rewriting

  return (
    <section
      aria-label={t('posts.splitThread.label')}
      className="mb-6 flex flex-col gap-3 rounded-md bg-secondary p-4"
    >
      <p className="text-sm text-foreground">
        <Trans
          i18nKey="posts.splitThread.over"
          values={{
            count: formatNumber(offer.length),
            platform,
            limit: formatNumber(offer.limit),
          }}
          components={{ figure: <span className="font-medium tabular-nums" /> }}
        />
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          // One primary at a time: over the cap the rewrite takes it.
          variant={tooLong ? 'outline' : 'accent'}
          size="sm"
          disabled={tooLong || busy}
          loading={splitting}
          onClick={onSplit}
        >
          <ScissorsIcon aria-hidden />
          {t('posts.splitThread.split')}
        </Button>
        <Button
          type="button"
          variant={tooLong ? 'accent' : 'outline'}
          size="sm"
          disabled={busy}
          loading={rewriting}
          onClick={onRewrite}
        >
          {t('posts.splitThread.rewrite')}
        </Button>
      </div>
      <p className="text-xs text-foreground">
        {offer.state === 'rewriteOnly'
          ? t('posts.splitThread.tooLong', { max: formatNumber(offer.max) })
          : offer.posts === null
            ? t('posts.splitThread.keepsWords')
            : t('posts.splitThread.makes', counted(offer.posts))}
      </p>
    </section>
  )
}
