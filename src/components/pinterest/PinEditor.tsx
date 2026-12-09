import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircleIcon,
  CropIcon,
  ImageIcon,
  SparkleIcon,
  TagIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAccountSettings, useLinkPreview } from '@/hooks/usePinterest'
import { formatTimecode } from '@/lib/platformVideo'
import {
  coverFrames,
  isPinShape,
  linkDomain,
  linkProblem,
  pinterestOptions,
  setPinOption,
  taggedLink,
} from '@/lib/pinterest'
import { cn } from '@/lib'
import type { PostAttachmentWithValidation } from '@/types/attachments'
import type { PublisherAccount } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import {
  SettingList,
  SettingRow as Row,
} from '@/components/posts/quickBar/parts'
import { linkProblemText } from './pinRules'

/**
 * The pin's own cards in the writing column (CON-591 board 2): where it sends
 * people, whether it says it was made with AI, and — on its picture — the
 * shape, Crop and Replace, and a Video Pin's cover. All of them write the
 * post through `changeDoc`, so they ride the autosave like the words do.
 */

type ChangeDoc = (fn: (p: Post) => void) => void

/**
 * The Link card (board 2 A): the destination link, stored in `cta_url` and
 * sent in Pinterest's own field rather than in the text. On blur the server
 * reads the page — its domain, title and picture, and whether it answered —
 * and the card says what is wrong with the link, if anything, and what is
 * sent once the account's tagging is on. Shown on any platform whose catalog
 * row says it takes a destination link, so a second network needs no new
 * card.
 */
export function LinkCard({
  doc,
  changeDoc,
  account,
  campaignName,
  readOnly,
  focusRequest,
}: {
  doc: Post
  changeDoc: ChangeDoc
  account: PublisherAccount | null
  campaignName: string
  readOnly: boolean
  /** Bumped to put the caret in the field — Edit link, Add a link. */
  focusRequest?: number
}) {
  const { t } = useTranslation()
  const fieldId = useId()
  const [draft, setDraft] = useState(doc.cta_url ?? '')
  // What the server is asked about: the link as it was when the field was
  // left, so typing doesn't fire a request per keystroke.
  const [checked, setChecked] = useState((doc.cta_url ?? '').trim())
  // The stored link moved without this field — a fix from Checks, an undo —
  // so the field follows it.
  const [stored, setStored] = useState(doc.cta_url ?? '')
  if ((doc.cta_url ?? '') !== stored) {
    setStored(doc.cta_url ?? '')
    setDraft(doc.cta_url ?? '')
    setChecked((doc.cta_url ?? '').trim())
  }
  const [input, setInput] = useState<HTMLInputElement | null>(null)
  useEffect(() => {
    if (focusRequest) input?.focus()
  }, [focusRequest, input])

  const settings = useAccountSettings(account?.id)
  const preview = useLinkPreview(checked)
  const problem = linkProblem(checked)
  const reachable = !!preview.data?.final_url
  const handle = account?.username || undefined

  const commit = () => {
    const next = draft.trim()
    setChecked(next)
    if (next === (doc.cta_url ?? '').trim()) return
    changeDoc((d) => {
      d.cta_url = next
      if (next) d.cta_type = 'link'
      else if (d.cta_type === 'link') d.cta_type = 'none'
    })
  }

  const status = !checked ? null : problem ? (
    <StatusLine tone="warn">{linkProblemText(problem, t)}</StatusLine>
  ) : preview.isFetching && !preview.data ? (
    <StatusLine tone="pending">{t('pinterest.link.checking')}</StatusLine>
  ) : preview.data && !reachable ? (
    <StatusLine tone="warn">{t('pinterest.link.unreachable')}</StatusLine>
  ) : preview.data ? (
    <StatusLine tone="ok">{t('pinterest.link.ok')}</StatusLine>
  ) : null

  const sent =
    checked && !problem
      ? settings.tagLinks
        ? handle
          ? t('pinterest.link.sentAs', {
              url: taggedLink(checked, campaignName),
              handle,
            })
          : t('pinterest.link.sentAsNoHandle', {
              url: taggedLink(checked, campaignName),
            })
        : t('pinterest.link.untagged')
      : null

  return (
    <Card
      title={t('pinterest.link.title')}
      qualifier={t('pinterest.link.qualifier')}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={fieldId} className="text-xs text-tertiary-foreground">
            {t('pinterest.link.label')}
          </label>
          <Input
            ref={setInput}
            id={fieldId}
            type="url"
            inputMode="url"
            value={draft}
            readOnly={readOnly}
            placeholder={readOnly ? undefined : t('pinterest.link.placeholder')}
            aria-invalid={!!problem}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commit()
              }
            }}
          />
          {status}
          {!checked && !readOnly && (
            <p className="text-xs text-tertiary-foreground">
              {t('pinterest.link.none')}
            </p>
          )}
        </div>

        {checked && !problem && preview.data && reachable && (
          <div className="flex items-center gap-3 bg-secondary p-3">
            {preview.data.image_url ? (
              <img
                src={preview.data.image_url}
                alt={t('pinterest.link.imageAlt')}
                referrerPolicy="no-referrer"
                className="size-14 shrink-0 object-cover"
              />
            ) : (
              <span className="flex size-14 shrink-0 items-center justify-center bg-tertiary text-tertiary-foreground">
                <ImageIcon className="size-5" aria-hidden />
              </span>
            )}
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-xs text-tertiary-foreground">
                {preview.data.domain || linkDomain(checked)}
              </span>
              {preview.data.title && (
                <span className="truncate text-sm font-medium">
                  {preview.data.title}
                </span>
              )}
            </span>
          </div>
        )}

        {sent && (
          <p className="flex items-start gap-1.5 text-xs text-tertiary-foreground">
            <TagIcon className="mt-px size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 break-all">{sent}</span>
          </p>
        )}
      </div>
    </Card>
  )
}

function StatusLine({
  tone,
  children,
}: {
  tone: 'ok' | 'warn' | 'pending'
  children: string
}) {
  return (
    <p
      className={cn(
        'flex items-center gap-1.5 text-xs',
        tone === 'warn' ? 'text-warning-ink' : 'text-tertiary-foreground',
      )}
    >
      {tone === 'ok' ? (
        <CheckCircleIcon
          weight="fill"
          className="size-3.5 shrink-0 text-positive"
        />
      ) : tone === 'warn' ? (
        <WarningCircleIcon
          weight="fill"
          className="size-3.5 shrink-0 text-warning"
        />
      ) : (
        <Spinner tone="onSurface" className="w-3.5" />
      )}
      {children}
    </p>
  )
}

/**
 * Pinterest's "AI modified" label (board 2 C). A choice the author makes: the
 * API doesn't yet set it for Ogen's own images, so it starts off.
 */
export function AiLabelCard({
  doc,
  changeDoc,
  readOnly,
}: {
  doc: Post
  changeDoc: ChangeDoc
  readOnly: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  const checked = pinterestOptions(doc).is_ai_generated ?? false
  return (
    <Card title={t('pinterest.ai.title')}>
      <div className="flex items-start gap-3">
        <Checkbox
          id={id}
          checked={checked}
          disabled={readOnly}
          className="mt-0.5"
          onCheckedChange={(next) =>
            changeDoc((d) =>
              setPinOption(
                d,
                'is_ai_generated',
                next === true ? true : undefined,
              ),
            )
          }
        />
        <label htmlFor={id} className="flex flex-col gap-0.5">
          <span className="text-sm">{t('pinterest.ai.label')}</span>
          <span className="text-xs text-tertiary-foreground">
            {t('pinterest.ai.body')}
          </span>
        </label>
      </div>
    </Card>
  )
}

/**
 * Beside a pin's picture (board 2 A): whether it is the 2:3 Pinterest shows
 * best, and Crop and Replace. Alt text is the tile's own control, under it.
 */
export function PinImageDetails({
  attachment,
  frozen,
  onCrop,
  onReplace,
  onDescribe,
}: {
  attachment: PostAttachmentWithValidation
  frozen: boolean
  onCrop: () => void
  onReplace: () => void
  /** Opens the picture's alt text. */
  onDescribe: () => void
}) {
  const { t } = useTranslation()
  const { width, height } = attachment
  const known = width > 0 && height > 0
  const shaped = isPinShape(width, height)
  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      {known && (
        <p className="flex items-start gap-1.5">
          {shaped ? (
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
          <span>
            {shaped
              ? t('pinterest.media.ratioOk', { width, height })
              : t('pinterest.media.ratioOff', { width, height })}
          </span>
        </p>
      )}
      {attachment.alt_text.trim() && (
        <p className="text-xs">
          <span className="text-tertiary-foreground">
            {t('pinterest.media.altText')}
          </span>{' '}
          {attachment.alt_text.trim()}
        </p>
      )}
      {!frozen && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onDescribe}
          >
            {t('pinterest.media.editAltText')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onCrop}>
            <CropIcon />
            <span>{t('pinterest.media.crop')}</span>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onReplace}>
            {t('pinterest.media.replace')}
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * A Video Pin's cover (board 2 B): five frames across the video, or
 * Pinterest's own pick. A frame is drawn by the browser from the video
 * itself — seeked, never read back — so it needs no picture of its own.
 */
export function CoverStrip({
  attachment,
  doc,
  changeDoc,
  frozen,
}: {
  attachment: PostAttachmentWithValidation
  doc: Post
  changeDoc: ChangeDoc
  frozen: boolean
}) {
  const { t } = useTranslation()
  const chosen = pinterestOptions(doc).cover_key_frame_ms
  const frames = coverFrames(attachment.duration_ms)
  const url = attachment.presigned_url
  const pick = (ms: number | undefined) =>
    changeDoc((d) => setPinOption(d, 'cover_key_frame_ms', ms))
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <SettingList>
        <Row label={t('pinterest.media.cover')}>
          <span className="text-xs text-tertiary-foreground">
            {t('pinterest.media.coverHint')}
          </span>
        </Row>
      </SettingList>
      <div
        role="radiogroup"
        aria-label={t('pinterest.media.cover')}
        className="flex flex-wrap gap-2"
      >
        <FrameButton
          selected={chosen === undefined}
          disabled={frozen}
          label={t('pinterest.media.coverAuto')}
          onPick={() => pick(undefined)}
        >
          <SparkleIcon
            className="size-4 text-tertiary-foreground"
            aria-hidden
          />
        </FrameButton>
        {url &&
          frames.map((ms) => (
            <FrameButton
              key={ms}
              selected={chosen === ms}
              disabled={frozen}
              label={t('pinterest.media.coverFrame', {
                time: formatTimecode(ms),
              })}
              onPick={() => pick(ms)}
            >
              <video
                src={`${url}#t=${(ms / 1000).toFixed(1)}`}
                preload="metadata"
                muted
                playsInline
                aria-hidden
                className="pointer-events-none size-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 bg-primary/80 text-center text-xs text-tertiary-foreground">
                {formatTimecode(ms)}
              </span>
            </FrameButton>
          ))}
      </div>
    </div>
  )
}

function FrameButton({
  selected,
  disabled,
  label,
  onPick,
  children,
}: {
  selected: boolean
  disabled: boolean
  label: string
  onPick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPick}
      className={cn(
        'relative flex h-16 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden bg-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
        selected ? 'ring-2 ring-foreground' : 'ring-1 ring-border',
      )}
    >
      {children}
    </button>
  )
}

/**
 * The Writing section's Pinterest line: what a pin reads like, and the offer
 * to have the assistant rewrite this one for Pinterest search.
 */
export function PinterestWriting({
  onRewrite,
  disabled,
}: {
  onRewrite?: (instruction: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation()
  return (
    <SettingList>
      <Row label={t('pinterest.editor.writingLabel')}>
        <span className="text-secondary-foreground">
          {t('pinterest.editor.writing')}
        </span>
      </Row>
      {onRewrite && (
        <Row label="">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onRewrite(t('pinterest.editor.rewriteInstruction'))}
          >
            <SparkleIcon />
            <span>{t('pinterest.editor.rewrite')}</span>
          </Button>
        </Row>
      )}
    </SettingList>
  )
}
