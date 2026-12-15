import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { Explainer } from '@/components/page-primitives/Explainer'
import { ModalContainer } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import {
  CampaignTypePicker,
  defaultCampaignTypeId,
} from '@/components/campaigns/CampaignTypePicker'
import { useCampaignTypes, useCreateCampaign } from '@/hooks/useCampaigns'
import { useLanguages } from '@/hooks/useLanguages'
import { useFeatureFlag } from '@/config/featureFlags'
import { LanguagePicker } from '@/components/language/LanguagePicker'
import { awaiting } from '@/lib/fetched'
import { defaultCampaignLanguage, findLanguage } from '@/lib/languages'

/**
 * The first step of a campaign: its name and its type.
 *
 * Creation used to happen on the click, dropping the user into an untitled
 * campaign on the default type. Both are decisions the rest of the campaign is
 * built on — the type picks the phase plan the content is generated against —
 * so they are asked for once, up front, instead of being defaults to discover
 * and correct later in Settings.
 */
export function CreateCampaignDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const languageEnabled = useFeatureFlag('campaign-language')
  const languagesQuery = useLanguages()
  const typesQuery = useCampaignTypes()
  const types = typesQuery.data
  // `awaiting`, not `isLoading` — see `lib/fetched`.
  const typesLoading = awaiting(typesQuery)
  const createCampaign = useCreateCampaign()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [typeId, setTypeId] = useState('')
  // The language the campaign will be written in: the workspace's, ready to
  // confirm, and "" until the catalog arrives.
  const [language, setLanguage] = useState('')

  // Reopening starts a new campaign, not a resumed one.
  useEffect(() => {
    if (open) {
      setName('')
      setTypeId('')
      setLanguage('')
    }
  }, [open])

  // The default lands as soon as the types do, whether that is before the
  // dialog opens or after.
  useEffect(() => {
    if (!typeId && types) setTypeId(defaultCampaignTypeId(types) ?? '')
  }, [types, typeId])

  // Where the default language comes from decides the hint under it, so both
  // are worked out together; the same as the type, it lands with the catalog.
  const languages = languagesQuery.data
  const languageDefault = languages
    ? defaultCampaignLanguage(
        languages.languages,
        languages.used_in_workspace,
        i18n.language,
      )
    : null
  useEffect(() => {
    if (open && !language && languageDefault) setLanguage(languageDefault.code)
  }, [open, language, languageDefault])
  const languageHint =
    languageDefault && language === languageDefault.code
      ? languageDefault.source === 'workspace'
        ? t('campaigns.create.language.workspace')
        : languageDefault.source === 'mixed'
          ? t('campaigns.create.language.mixed')
          : null
      : null
  const pickedLanguage = findLanguage(languages?.languages, language)

  const trimmed = name.trim()
  const canCreate = trimmed !== '' && typeId !== '' && !createCampaign.isPending

  const submit = () => {
    if (!canCreate) return
    createCampaign.mutate(
      {
        name: trimmed,
        campaign_type_id: typeId,
        // An unanswered catalog leaves it to the server's own default.
        ...(languageEnabled && language ? { language } : {}),
      },
      {
        onSuccess: (campaign) => {
          onClose()
          navigate({
            to: '/campaigns/$campaignId',
            params: { campaignId: campaign.id },
          })
        },
        // No onError: `useCreateCampaign` carries this wording as
        // `meta.errorTitle` and the mutation-cache default raises the toast.
      },
    )
  }

  return (
    <ModalContainer
      isOpen={open}
      onClose={onClose}
      title="New campaign"
      size="xlarge"
      height="large"
    >
      <form
        className="flex min-h-0 flex-1 flex-col gap-6"
        noValidate
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {/* With the language beside the name, on one row: the type list
            below keeps its height. On a narrow screen the row stacks. */}
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Label htmlFor="new-campaign-name">Campaign name</Label>
            <Input
              id="new-campaign-name"
              name="new-campaign-name"
              autoFocus
              autoComplete="off"
              placeholder="e.g. Spring product launch"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {languageEnabled && (
            <div className="flex flex-col gap-2 sm:w-[300px] sm:shrink-0">
              <Label htmlFor="new-campaign-language">
                {t('languagePicker.label')}
              </Label>
              <LanguagePicker
                id="new-campaign-language"
                value={language}
                onChange={setLanguage}
              />
              {pickedLanguage && (
                <p className="text-xs text-tertiary-foreground">
                  {languageHint ??
                    t('campaigns.create.language.other', {
                      language: pickedLanguage.native_name,
                    })}
                </p>
              )}
            </div>
          )}
        </div>

        {/* The only part that grows: the name field above and the buttons
            below keep their place while the list of types takes the rest. */}
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <Label>Campaign type</Label>
          {/* Teaching only — every card below states what its own type does,
              so closing this costs nothing. */}
          <Explainer id="campaign-type">
            The type sets the phases your content is planned and written
            against, so it shapes every post the campaign produces. Pick the
            outcome you're after — you can't easily change it later.
          </Explainer>
          {typesLoading ? (
            <div className="flex h-24 items-center justify-center">
              <Spinner />
            </div>
          ) : (
            // Scrolls only when the cards genuinely outgrow the window — on a
            // normal screen all five now fit without moving. px-1 keeps focus
            // rings off the clipping edge.
            <div className="min-h-0 flex-1 overflow-y-auto px-1 py-1">
              <CampaignTypePicker
                types={types ?? []}
                value={typeId}
                onChange={setTypeId}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!canCreate}
            loading={createCampaign.isPending}
          >
            {t('campaigns.create.submit')}
          </Button>
        </div>
      </form>
    </ModalContainer>
  )
}
