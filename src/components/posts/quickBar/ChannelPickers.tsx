import { CaretDownIcon, SquaresFourIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import type { PlatformInfo, PlatformPostType } from '@/lib/platformDictionary'
import { getPostTypeLabel } from '@/lib/platformDictionary'
import { cn } from '@/lib'
import { InfoRow, Mark, Marked, QuickBarTrigger, WarningHint } from './parts'

/**
 * What the trigger says while the post is deciding for itself.
 *
 * Two things at once, and both are load-bearing: *Auto* is the state the picker
 * is in, and the format beside it is what the post would publish as right now.
 * Showing only the first leaves the author unable to see what Auto decided
 * without opening the menu; showing only the second is indistinguishable from
 * a type somebody chose, which is exactly the difference the picker exists to
 * report.
 */
function AutoLabel({
  platform,
  resolved,
}: {
  platform: PlatformInfo
  /** The slug Auto landed on, or '' while it is pending or nothing fits. */
  resolved: string
}) {
  const { t } = useTranslation()
  return (
    <span className="truncate">
      {resolved
        ? t('posts.postType.autoResolved', {
            type: getPostTypeLabel(platform, resolved),
          })
        : t('posts.postType.auto')}
    </span>
  )
}

/**
 * What this post goes out as, once "Post to" (`PostToSelector`) has said
 * where. Offered from what the *campaign* enables, not what the platform can
 * do; the bar passes the list in.
 *
 * It takes `readOnly` for a submitted post (CON-251) and answers it with
 * **plain text rather than a disabled trigger**: a greyed-out dropdown with a
 * caret still on it reads as a control that is broken, and the type a
 * published post went out as is a fact, not a control.
 */
export function PostTypePicker({
  platform,
  selected,
  types,
  connectedSlugs,
  auto,
  resolved,
  disabled,
  readOnly,
  onSelect,
}: {
  /** Always set — the bar hides this picker entirely until a platform is. */
  platform: PlatformInfo
  /** The slug on the post, or '' while none is chosen. */
  selected: string
  /** What this campaign enables for the platform. */
  types: PlatformPostType[]
  /** The subset a *connected* publisher supports; the rest are flagged. */
  connectedSlugs: ReadonlySet<string>
  /**
   * Auto is offered: the empty slug may be written, and means "the post
   * decides". False once the post has left `draft`, where the server requires a
   * concrete type on every PUT — so a post cannot be talked back into having no
   * format at a point where saving it would fail, and an unset type there is a
   * gap the trigger warns about.
   */
  auto?: boolean
  /** What Auto resolved to; only read when `auto` and nothing is `selected`. */
  resolved?: string
  disabled?: boolean
  /** The post is submitted: show what it went out as, offer nothing. */
  readOnly?: boolean
  onSelect: (slug: string) => void
}) {
  const { t } = useTranslation()
  // Auto never renders read-only, and doesn't have to: leaving `draft` writes
  // the resolution down, so every post the read-only branch ever sees has a
  // slug of its own.
  const automatic = !!auto && !selected

  if (readOnly) {
    return (
      <Marked
        mark={<SquaresFourIcon />}
        className={cn(!selected && 'text-tertiary-foreground')}
      >
        {selected
          ? getPostTypeLabel(platform, selected)
          : t('posts.noPostType')}
      </Marked>
    )
  }

  return (
    <DropdownMenu>
      <QuickBarTrigger
        label={t('posts.editor.settings.postTypeChange')}
        disabled={disabled}
      >
        {automatic ? (
          <>
            <Mark>
              <SquaresFourIcon />
            </Mark>
            <AutoLabel platform={platform} resolved={resolved ?? ''} />
          </>
        ) : selected ? (
          <>
            <Mark>
              <SquaresFourIcon />
            </Mark>
            <span>{getPostTypeLabel(platform, selected)}</span>
          </>
        ) : (
          <>
            <WarningHint
              text={t('posts.editor.settings.postTypePickHint', {
                platform: platform.name,
              })}
            />
            <span>{t('posts.editor.settings.postTypePick')}</span>
          </>
        )}
        <CaretDownIcon className="size-3 text-tertiary-foreground" />
      </QuickBarTrigger>
      <DropdownMenuContent align="start">
        {auto && (
          <>
            <DropdownMenuItem onSelect={() => onSelect('')}>
              <span className={cn(automatic && 'font-medium')}>
                {t('posts.postType.auto')}
              </span>
              <span className="ml-auto pl-4 text-xs text-tertiary-foreground">
                {t('posts.postType.autoHint')}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {types.map((type) => (
          <DropdownMenuItem
            key={type.slug}
            onSelect={() => onSelect(type.slug)}
          >
            <span className={cn(type.slug === selected && 'font-medium')}>
              {type.label}
            </span>
            {/* Still offered: a campaign may plan for a type before the
                account that publishes it is connected. The note is what keeps
                that from looking like a working choice. */}
            {!connectedSlugs.has(type.slug) && (
              <span className="ml-auto pl-4 text-xs text-tertiary-foreground">
                {t('posts.editor.settings.notConnected')}
              </span>
            )}
          </DropdownMenuItem>
        ))}
        {types.length === 0 && (
          <InfoRow>{t('posts.editor.settings.postTypeNone')}</InfoRow>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
