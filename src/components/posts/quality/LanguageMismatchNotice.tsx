import { useTranslation } from 'react-i18next'
import { TranslateIcon } from '@phosphor-icons/react'
import { NoticeShell } from '@/components/entitlements/parts'
import { useFeatureFlag } from '@/config/featureFlags'
import { languageName } from '@/lib/languages'
import type { QualityLanguage } from '@/types/quality'

/** What the panel can do about a post in another language. */
export type LanguageMismatchActions = {
  /** Rewrites the post in `language` as a new version. */
  onTranslate: (language: string) => void
  /** Keeps the language the post is in. */
  onKeep: () => void
  busy?: boolean
}

/**
 * Post quality's language check (CON-613, board 4 D): the post isn't in its
 * campaign's language, and nobody chose to keep it that way. Advisory only —
 * it never stands between the post and Schedule. Two answers: translate it as
 * a new version, or keep it. Without `actions` (a harness, a locked post) it
 * states the fact and offers nothing.
 */
export function LanguageMismatchNotice({
  language,
  actions,
}: {
  language: QualityLanguage | undefined
  actions?: LanguageMismatchActions
}) {
  const { t, i18n } = useTranslation()
  const on = useFeatureFlag('campaign-language')
  if (!on || !language?.mismatch) return null
  const post =
    languageName(language.detected, i18n.language) ?? language.detected
  const campaign =
    languageName(language.campaign, i18n.language) ?? language.campaign
  return (
    <NoticeShell
      icon={<TranslateIcon className="size-4" />}
      title={t('postLanguage.mismatch.title', { post, campaign })}
      action={
        actions && {
          label: t('postLanguage.mismatch.translate', { campaign }),
          onClick: () => actions.onTranslate(language.campaign),
          disabled: actions.busy,
        }
      }
      secondaryAction={
        actions && {
          label: t('postLanguage.mismatch.keep', { post }),
          onClick: actions.onKeep,
          disabled: actions.busy,
        }
      }
    >
      {t('postLanguage.mismatch.body')}
    </NoticeShell>
  )
}
