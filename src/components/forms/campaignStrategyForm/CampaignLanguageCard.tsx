import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { counted, formatNumber } from '@/lib/intl'
import { InfoIcon } from '@phosphor-icons/react'
import { Card } from '@/components/ui/card'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { LanguagePicker } from '@/components/language/LanguagePicker'
import { useLanguageChangePreview, useLanguages } from '@/hooks/useLanguages'
import { findLanguage } from '@/lib/languages'
import type { Campaign } from '@/types/campaigns'
import type { Language } from '@/types/languages'
import { nativeLanguageName } from './nativeLanguageName'
import type { StrategyFormValues } from './schema'

/**
 * The Campaign language card (CON-613, board 1): the language Ogen writes the
 * campaign in, picked from the API's catalog, with a line on what it governs
 * and how one request can ask for another. Second on Strategy, under
 * Messaging, because it shapes everything the campaign has written for it.
 *
 * Picking another language than the saved one says, before Save, what Ogen
 * will redo and what stays (board 3 A). Save itself asks once more — see
 * `LanguageChangeDialog` and the form's `save`.
 */
export function CampaignLanguageCard({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation()
  const form = useFormContext<StrategyFormValues>()
  const languages = useLanguages()
  const all = languages.data?.languages
  const picked = form.watch('language')
  const known = findLanguage(all, picked)
  const changed = picked !== campaign.language && known !== undefined

  return (
    <Card title={t('campaigns.language.title')} capped>
      <div className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="language"
          render={({ field }) => (
            <FormItem className="max-w-[340px]">
              <FormLabel>{t('languagePicker.label')}</FormLabel>
              <FormControl>
                <LanguagePicker value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {known ? (
          <p className="text-xs text-tertiary-foreground">
            {t('campaigns.language.hint', { language: known.native_name })}
          </p>
        ) : (
          all !== undefined && (
            <p className="text-xs text-warning-ink">
              {t('campaigns.language.unset')}
            </p>
          )
        )}
        {changed && (
          <LanguageChangeNotice
            campaignId={campaign.id}
            language={picked}
            all={all}
            oldLanguage={campaign.language}
          />
        )}
      </div>
    </Card>
  )
}

/** What saving the picked language would redo and what stays (board 3 A). */
function LanguageChangeNotice({
  campaignId,
  language,
  oldLanguage,
  all,
}: {
  campaignId: string
  language: string
  oldLanguage: string
  all: Language[] | undefined
}) {
  const { t } = useTranslation()
  const preview = useLanguageChangePreview(campaignId, language, true)
  const name = nativeLanguageName(all, language)
  const old = nativeLanguageName(all, oldLanguage)
  const p = preview.data
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-md bg-secondary px-4 py-3 text-sm text-foreground"
    >
      <InfoIcon className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
      {!p && preview.isError ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t('campaigns.language.previewFailed')}</span>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => void preview.refetch()}
          >
            {t('campaigns.language.previewRetry')}
          </Button>
        </p>
      ) : !p ? (
        <p className="text-secondary-foreground">
          {t('campaigns.language.previewLoading')}
        </p>
      ) : p.assets_to_reread + p.ideas_to_replace === 0 ? (
        <p>{t('campaigns.language.previewNothing', { language: name })}</p>
      ) : (
        <div className="flex flex-col gap-1">
          {p.assets_to_reread > 0 && (
            <p>
              {t('campaigns.language.previewAssets', {
                ...counted(p.assets_to_reread),
                language: name,
              })}
            </p>
          )}
          {p.ideas_to_replace > 0 && (
            <p>
              {t(
                'campaigns.language.previewIdeas',
                counted(p.ideas_to_replace),
              )}
            </p>
          )}
          <p>
            {t('campaigns.language.previewStays', {
              old,
              kept: formatNumber(p.ideas_kept),
              drafts: formatNumber(p.drafts),
              scheduled: formatNumber(p.scheduled_or_published),
            })}
          </p>
        </div>
      )}
    </div>
  )
}
