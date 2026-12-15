import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { counted, formatNumber } from '@/lib/intl'
import type { LanguageChangePreview } from '@/types/languages'

/**
 * The confirm step on Save when the campaign's language changed and there is
 * something to redo (CON-613, board 3 B): re-reading assets uses the monthly
 * allowance, and undecided ideas are replaced. Kept ideas, drafts and posts
 * are named as staying, so nobody expects them translated.
 *
 * Cancel leaves the change pending on the page; it is not reverted.
 */
export function LanguageChangeDialog({
  open,
  campaignName,
  language,
  oldLanguage,
  preview,
  onConfirm,
  onCancel,
}: {
  open: boolean
  campaignName: string
  /** The new language's own name ("Français"). */
  language: string
  /** The language the campaign is written in now, by its own name. */
  oldLanguage: string
  preview: LanguageChangePreview | null
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  return (
    <ModalContainer
      isOpen={open}
      onClose={onCancel}
      title={t('campaigns.language.dialog.title', { language })}
      size="small"
    >
      <div className="flex flex-col gap-4 text-sm text-foreground">
        <p>
          {t('campaigns.language.dialog.body', {
            campaign: campaignName,
            language,
          })}
        </p>
        {preview && (
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {preview.assets_to_reread > 0 && (
              <li>
                {t(
                  'campaigns.language.dialog.assets',
                  counted(preview.assets_to_reread),
                )}
                {preview.analyses_left_this_month != null && (
                  <>
                    {' '}
                    {t('campaigns.language.dialog.allowance', {
                      ...counted(preview.assets_to_reread),
                      left: formatNumber(preview.analyses_left_this_month),
                    })}
                  </>
                )}
              </li>
            )}
            {preview.ideas_to_replace > 0 && (
              <li>
                {t('campaigns.language.dialog.ideas', {
                  ...counted(preview.ideas_to_replace),
                  language,
                })}
              </li>
            )}
            <li>
              {t('campaigns.language.dialog.stays', {
                old: oldLanguage,
                kept: formatNumber(preview.ideas_kept),
                drafts: formatNumber(preview.drafts),
                scheduled: formatNumber(preview.scheduled_or_published),
              })}
            </li>
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t('campaigns.language.dialog.cancel')}
          </Button>
          <Button type="button" onClick={onConfirm}>
            {t('campaigns.language.dialog.confirm', { language })}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}
