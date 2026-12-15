import { useCallback, useEffect, useRef, useState } from 'react'
import { formatList } from '@/lib/intl'
import {
  targetedBefore,
  useAssistantRemovalStore,
} from '@/stores/assistantRemovalStore'
import { useTranslation } from 'react-i18next'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { useQueryClient } from '@tanstack/react-query'
import {
  campaignKey,
  useCampaignPhases,
  useCampaignTypes,
  useUpdateCampaign,
} from '@/hooks/useCampaigns'
import {
  CampaignPhasesCard,
  type PhasePlanPending,
} from '@/components/campaigns/CampaignPhasesCard'
import { ApiError } from '@/services/api/errors'
import { toast } from '@/stores/toastStore'
import {
  CampaignTypeCard,
  CampaignTypePicker,
} from '@/components/campaigns/CampaignTypePicker'
import { Card } from '@/components/ui/card'
import { useRegisterSettingsSave } from '@/components/settings/settingsSave'
import { registerPendingSave } from '@/lib/pendingSaves.ts'
import { cn } from '@/lib'
import {
  selectCampaignRunning,
  useAssistantStore,
} from '@/stores/assistantStore'
import type {
  Campaign,
  CampaignPlatform,
  CampaignType,
} from '@/types/campaigns'
import { toNumberOrNull, toISODateTime } from './shared'
import { campaignToPayload } from '@/lib/campaignPayload'
import { AccountsControl } from './AccountsControl'
import { PlatformsControl } from './PlatformsControl'
import { useFeatureFlag } from '@/config/featureFlags'
import { EndDateField } from './EndDateField'
import { MessagingCard } from './MessagingCard'
import { PostGoalCard } from './PostGoalCard'
import { SchedulingCard } from './SchedulingCard'
import { CampaignBrandCard } from '@/components/brand/CampaignBrandCard'
import { CampaignSeriesCard } from '@/components/series/CampaignSeriesCard'
import { FromTheWorkspace } from '@/components/strategy/FromTheWorkspace'
import { PageColumns } from '@/components/page-primitives/PageColumns'
import {
  strategyDefaultValues,
  strategySchema,
  type StrategyFormValues,
} from './schema'
import { awaiting } from '@/lib/fetched'
import { useLanguages } from '@/hooks/useLanguages'
import { getLanguageChangePreview } from '@/services/api/languages'
import { markReread } from '@/lib/campaignReread'
import type { LanguageChangePreview } from '@/types/languages'
import { CampaignLanguageCard } from './CampaignLanguageCard'
import { nativeLanguageName } from './nativeLanguageName'
import { LanguageChangeDialog } from './LanguageChangeDialog'

/**
 * The chosen type out of the fetched list. Falls back to the campaign's own
 * hydrated relation at the call site, so the card names the type on the first
 * frame instead of reading "No type set" until the list arrives.
 */
function typeById(
  types: CampaignType[] | undefined,
  id: string,
): CampaignType | undefined {
  return types?.find((t) => t.id === id)
}

type Props = {
  campaign: Campaign
}

/**
 * Strategy — everything the campaign commits to, on one page.
 *
 * **The merge this is.** Brief and Settings were two screens over one row,
 * split along how the fields are typed rather than what they mean: the brief
 * asked what the campaign says, and settings asked what it is configured with,
 * and both were answering "what is this campaign meant to do". Reading either
 * alone told you half of what the assistant plans against. They are one page
 * now, in the order the campaign is actually decided — what it says, what kind
 * of thing it is, over what window, at what rate, when it goes out, on which
 * channels, for how much.
 *
 * What did not come along is everything that is about the record rather than
 * the commitment — its name, its tags, archiving and deleting it. Those are the
 * Settings page's, on the footer's gear, where the workspace's own settings sit
 * at level 0.
 *
 * One form, one Save. The cards read it through `useFormContext` and the
 * header's Save applies the lot, so a page that says "unsaved changes" means
 * all of them.
 */
export function CampaignStrategyForm({ campaign }: Props) {
  const form = useForm<StrategyFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(strategySchema as any),
    defaultValues: strategyDefaultValues(campaign),
  })

  const { t } = useTranslation()
  const typesQuery = useCampaignTypes()
  const types = typesQuery.data
  // `awaiting`, not `isLoading` — see `lib/fetched`.
  const typesLoading = awaiting(typesQuery)

  // The type is stated, not offered — the chooser only appears once the user
  // asks for it by name.
  const [changingType, setChangingType] = useState(false)

  // No autosave here: edits mark the page dirty and are applied by the
  // header's Save button (settingsSave context), like the settings page.
  const { isDirty, dirtyFields } = form.formState
  const qc = useQueryClient()
  // Toasts its own failures: a type the server has just locked is worded
  // here, from the catalogue, instead of by the server's prose (CON-166).
  const { mutateAsync: updateCampaign } = useUpdateCampaign({
    errorToast: false,
  })

  // The type locks once a post is planned against one of its phases. The
  // count is read off the phase plan, which the card below fetches anyway.
  const phasesQuery = useCampaignPhases(campaign.id)
  const phasedPosts = phasesQuery.data?.phases.reduce(
    (sum, p) => sum + p.post_count,
    0,
  )
  const typeLocked = campaign.type_locked

  // What the phase plan on screen doesn't know yet. The type wins: a new type
  // brings different phases, so its dates are moot until it is saved.
  const phasesPending: PhasePlanPending = dirtyFields.campaign_type_id
    ? 'type'
    : dirtyFields.start_date || dirtyFields.end_date
      ? 'dates'
      : null

  // The Campaign language card replaces Spend & language; off, the page is
  // as it was and Save round-trips the language like any other field.
  const languageEnabled = useFeatureFlag('campaign-language')
  const languages = useLanguages()
  // The confirm step on Save while a new language waits for an answer, bound
  // to the language it was opened for.
  const [confirming, setConfirming] = useState<{
    language: string
    preview: LanguageChangePreview
    resolve: (ok: boolean) => void
  } | null>(null)
  // The open confirmation's answer, so leaving the page can answer it: the
  // campaign's Save waits on every card, and an unanswered one would leave
  // it spinning for good.
  const pendingAnswer = useRef<((ok: boolean) => void) | null>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      pendingAnswer.current?.(false)
      pendingAnswer.current = null
    }
  }, [])
  // The campaign this form is showing now. The route keys the form by the
  // campaign, so this only moves if a caller reuses one instance; a save that
  // started on another campaign is answered no and goes nowhere.
  const campaignNow = useRef(campaign.id)
  useEffect(() => {
    if (campaignNow.current === campaign.id) return
    campaignNow.current = campaign.id
    pendingAnswer.current?.(false)
    pendingAnswer.current = null
  }, [campaign.id])

  /**
   * A new language asks once more before it is saved, when it has something
   * to redo: re-reading the assets uses the monthly allowance. Cancel answers
   * false and the change stays pending on the page. A preview that can't be
   * read is no answer either: the change stays pending and the toast says
   * why, rather than redoing work nobody was shown.
   */
  const confirmLanguage = useCallback(
    async (language: string): Promise<boolean> => {
      const preview = await qc
        .fetchQuery({
          queryKey: ['campaigns', campaign.id, 'language-change', language],
          queryFn: () => getLanguageChangePreview(campaign.id, language),
        })
        .catch(() => null)
      if (!preview) {
        toast.error(t('campaigns.language.previewFailedTitle'), {
          description: t('campaigns.language.previewFailedBody'),
        })
        return false
      }
      // The page was left, or another language was picked, while the preview
      // loaded: this one is no longer the change being saved.
      if (
        !mounted.current ||
        campaignNow.current !== campaign.id ||
        form.getValues('language') !== language
      )
        return false
      if (preview.assets_to_reread + preview.ideas_to_replace === 0) return true
      const ok = await new Promise<boolean>((resolve) => {
        pendingAnswer.current = resolve
        setConfirming({ language, preview, resolve })
      })
      pendingAnswer.current = null
      if (mounted.current) setConfirming(null)
      return ok
    },
    [campaign.id, form, qc, t],
  )

  // Picking another language while the confirmation is open cancels it; the
  // newer pick stays pending for the next Save.
  const pickedLanguage = useWatch({ control: form.control, name: 'language' })
  useEffect(() => {
    if (confirming && pickedLanguage !== confirming.language)
      confirming.resolve(false)
  }, [confirming, pickedLanguage])

  /**
   * Saves the page. `holdLanguage` keeps a changed language out of the save
   * and pending on the page: the assistant's pre-turn flush lands every other
   * edit without a dialog in the middle of a turn.
   */
  const saveWith = useCallback(
    async ({ holdLanguage = false } = {}) => {
      let v = form.getValues()
      const languageChanged =
        languageEnabled && v.language !== campaign.language
      if (languageChanged && !holdLanguage) {
        if (!(await confirmLanguage(v.language))) return
        // Saves what was confirmed: the language the dialog named, and every
        // other field as it is now.
        const confirmed = v.language
        v = form.getValues()
        if (v.language !== confirmed || campaignNow.current !== campaign.id)
          return
      }
      const language =
        languageChanged && holdLanguage ? campaign.language : v.language
      const payload = campaignToPayload(campaign, {
        description: v.description,
        target_persona: v.target_persona,
        key_messages: v.key_messages,
        tone_guidelines: v.tone_guidelines,
        campaign_type_id: v.campaign_type_id,
        start_date: toISODateTime(v.start_date),
        end_date: toISODateTime(v.end_date),
        estimated_post_count: toNumberOrNull(v.estimated_post_count),
        goal_cadence: v.goal_cadence,
        publishing_time: v.publishing_time,
        timezone: v.timezone,
        publishing_days: v.publishing_days,
        spread_minutes: v.spread_minutes,
        budget: toNumberOrNull(v.budget),
        currency: v.currency,
        language,
        target_platforms: v.target_platforms,
      })
      let saved
      try {
        saved = await updateCampaign({ id: campaign.id, payload })
      } catch (err) {
        if (err instanceof ApiError && err.code === 'campaign_type_locked') {
          // A post was planned against the phases since this page loaded. Put
          // the type back and leave everything else dirty for the next Save;
          // the refetch brings `type_locked` with it.
          form.resetField('campaign_type_id', {
            defaultValue: campaign.campaign_type_id,
          })
          setChangingType(false)
          qc.invalidateQueries({ queryKey: campaignKey(campaign.id) })
          toast.error(t('campaigns.type.lockedToastTitle'), {
            description: t('campaigns.type.lockedToastBody'),
          })
        } else if (
          err instanceof ApiError &&
          err.code === 'unsupported_language'
        ) {
          // The catalog moved under the page. Put the saved language back and
          // leave everything else dirty for the next Save.
          form.resetField('language', { defaultValue: campaign.language })
          toast.error(t('campaigns.language.unsupportedTitle'), {
            description: t('campaigns.language.unsupportedBody', {
              language: nativeLanguageName(
                languages.data?.languages,
                campaign.language,
              ),
            }),
          })
        } else {
          // What the mutation cache would have said (CON-164).
          // `apiJson` always throws with a message written for the user.
          toast.error(err instanceof Error ? err.message : String(err))
        }
        throw err
      }
      // Re-baseline so the form is pristine against what was just saved — all
      // but a held language, which stays pending for the page's own Save.
      if (languageChanged && holdLanguage) {
        form.reset({ ...v, language: campaign.language })
        form.setValue('language', v.language, { shouldDirty: true })
      } else {
        form.reset(v)
      }
      if (languageChanged && !holdLanguage) markReread(campaign.id, v.language)
      // A type change, or dates that left a phase no days, drop a hand-edited
      // plan back to the even split. The campaign's invalidation re-reads it;
      // this says why the dates below just moved.
      if (saved.phase_plan_reset) {
        toast.info(t('campaigns.phases.resetBySave'))
      }
    },
    [
      campaign,
      confirmLanguage,
      form,
      languageEnabled,
      languages.data,
      qc,
      t,
      updateCampaign,
    ],
  )
  const save = useCallback(() => saveWith(), [saveWith])
  useRegisterSettingsSave('campaign-strategy', isDirty, save)

  /**
   * Adding or removing a platform persists on the spot. It builds on the
   * server's campaign rather than the form's values, so pending edits to the
   * other fields stay pending — this toggle must not smuggle them out. Only
   * target_platforms is re-baselined, leaving the rest dirty.
   */
  const { mutate: updateCampaignNow } = useUpdateCampaign({
    errorTitle: 'Unable to update platforms',
  })
  const commitPlatforms = useCallback(
    (next: CampaignPlatform[]) => {
      const previous = form.getValues('target_platforms')
      form.setValue('target_platforms', next)
      updateCampaignNow(
        {
          id: campaign.id,
          payload: campaignToPayload(campaign, { target_platforms: next }),
        },
        {
          onSuccess: () =>
            form.resetField('target_platforms', { defaultValue: next }),
          onError: () => {
            // The optimistic setValue above must not outlive a rejected
            // request: left in place (and dirty), the header's Save would
            // quietly push the very change the server just refused.
            // The toast is the hook's `errorTitle`, not ours — CON-164.
            form.resetField('target_platforms', { defaultValue: previous })
          },
        },
      )
    },
    [campaign, form, updateCampaignNow],
  )

  // Watched rather than read from the campaign: adding a platform persists
  // immediately, so the heading's warning has to clear on the click.
  const targetPlatforms = form.watch('target_platforms')
  const noPlatforms = targetPlatforms.length === 0

  // A card behind a flag that is off simply means the page doesn't offer those
  // fields — the values it holds are still the campaign's own, and Save
  // round-trips them untouched.
  const accountsEnabled = useFeatureFlag('campaign-accounts')
  // What the assistant just took off, struck through with a band saying so
  // until the page reloads (CON-483).
  const removals = useAssistantRemovalStore((s) => s.removals[campaign.id])
  const removal = removals?.length
    ? {
        removed: formatList(removals.map((r) => r.removed)),
        before: targetedBefore(removals),
      }
    : undefined

  // `enrichBrief` rewrites all four messaging fields, and `setCampaignDates` /
  // `redistributePosts` rewrite the window and the schedule (CON-112 §6.5,
  // CON-115) — which is now one page, so it is held read-only for the length
  // of a turn as a whole.
  const assistantRunning = useAssistantStore(selectCampaignRunning(campaign.id))

  // Land pending edits before the turn starts: the tools above overwrite the
  // very columns this form is holding, so anything unsaved would be lost to a
  // rewrite the user did not see happen.
  const flushIfDirty = useCallback(async () => {
    if (!form.formState.isDirty) return
    // A new language alone has nothing to land before the turn: it waits for
    // the page's Save and its confirm step. With the flag off the language is
    // an ordinary field and lands like the rest.
    const dirty = Object.keys(form.formState.dirtyFields)
    if (languageEnabled && dirty.length === 1 && dirty[0] === 'language') return
    try {
      await saveWith({ holdLanguage: true })
    } catch {
      // Toasted by the mutation-cache default (CON-164); swallowed here so a
      // rejection can't escape into the assistant turn awaiting this flush.
    }
  }, [form, languageEnabled, saveWith])
  useEffect(
    () => registerPendingSave(campaign.id, flushIfDirty),
    [campaign.id, flushIfDirty],
  )

  // Adopt whatever the server holds whenever it changes and there is nothing
  // of the user's to lose. Deliberately not gated on the turn *finishing*: the
  // status flip and the refetch are separate renders in either order, so a
  // one-shot transition can fire before the new values have arrived and reset
  // the form to the ones the assistant just replaced.
  //
  // A language change waiting for Save is no edit of the other fields, so it
  // doesn't stop them following the server: they are rebased on the refreshed
  // campaign and the picked language is put back, still pending. Otherwise a
  // Save after an assistant turn would send the old brief over its rewrite.
  useEffect(() => {
    if (!form.formState.isDirty) {
      form.reset(strategyDefaultValues(campaign))
      return
    }
    const dirty = Object.keys(form.formState.dirtyFields)
    if (languageEnabled && dirty.length === 1 && dirty[0] === 'language') {
      const picked = form.getValues('language')
      form.reset(strategyDefaultValues(campaign))
      if (picked !== campaign.language)
        form.setValue('language', picked, { shouldDirty: true })
    }
  }, [campaign, form, languageEnabled])

  return (
    <Form {...form}>
      <form noValidate autoComplete="off">
        <fieldset
          disabled={assistantRunning}
          className={cn(
            'min-w-0 transition-opacity',
            assistantRunning && 'opacity-60',
          )}
        >
          {/* Two columns, as on Strategy for all campaigns: what the campaign
              commits to in the main one, and when each phase of its type runs
              beside it — a plan over the whole window, read against every card
              in the main column rather than as one step down it. */}
          <PageColumns
            stickyAside
            aside={
              <CampaignPhasesCard
                campaignId={campaign.id}
                pending={phasesPending}
              />
            }
          >
            {/* What the campaign says, first: every card under it is a
              constraint on how much of it goes out and where, and reads as
              bookkeeping without the claim it is serving. */}
            <MessagingCard campaign={campaign} />

            {/* Second, under what the campaign says: the language decides
              every word Ogen writes for it. */}
            {languageEnabled && <CampaignLanguageCard campaign={campaign} />}

            <Card title={t('campaigns.strategy.commitment')} capped>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-5">
                <FormField
                  control={form.control}
                  name="start_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('campaigns.strategy.startDate')}</FormLabel>
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <EndDateField
                  type={
                    typeById(types, form.watch('campaign_type_id')) ??
                    campaign.campaign_type
                  }
                />
                {/* The type used to own a card at the top of the page, which put
                the campaign's least changeable decision above its name. It
                belongs with the rest of what the campaign *is* — stated, not
                offered, because it picks the phase plan every post is written
                against and switching it mid-campaign is something the product
                means to restrict. */}
                <FormField
                  control={form.control}
                  name="campaign_type_id"
                  render={({ field }) => (
                    <FormItem className="lg:col-span-2">
                      <FormLabel>{t('campaigns.type.label')}</FormLabel>
                      {changingType ? (
                        <div className="flex flex-col gap-3">
                          <CampaignTypePicker
                            types={types ?? []}
                            value={field.value}
                            onChange={(id) => {
                              field.onChange(id)
                              setChangingType(false)
                            }}
                            disabled={typesLoading}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            className="self-start"
                            onClick={() => setChangingType(false)}
                          >
                            {t('campaigns.type.cancel')}
                          </Button>
                        </div>
                      ) : (
                        <CampaignTypeCard
                          type={
                            typeById(types, field.value) ??
                            campaign.campaign_type
                          }
                          action={
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={typesLoading || typeLocked}
                              onClick={() => setChangingType(true)}
                            >
                              {t('campaigns.type.change')}
                            </Button>
                          }
                        />
                      )}
                      {typeLocked && (
                        <p className="text-sm">
                          {phasedPosts
                            ? t('campaigns.type.locked', { count: phasedPosts })
                            : t('campaigns.type.lockedUncounted')}
                        </p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </Card>

            {/* How much the campaign should produce, then when it goes out. The
            post target used to sit in Advanced next to budget and language,
            where it read as trivia rather than as the rate the assistant plans
            against. */}
            <PostGoalCard campaignId={campaign.id} />

            <SchedulingCard />

            <Card
              title={
                accountsEnabled
                  ? 'Accounts & Post Types'
                  : 'Platforms & Post Types'
              }
              // A status rather than a bare dot: it comes and goes, and after
              // the title it shifts nothing sideways as platforms are added.
              // Same warning tone as the summary line inside.
              status={
                noPlatforms
                  ? {
                      label: accountsEnabled
                        ? 'No accounts selected'
                        : 'No platforms selected',
                      tone: 'warn',
                    }
                  : undefined
              }
              capped
            >
              {removal && (
                <p className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border border-accent bg-accent/5 px-3 py-2 text-sm text-foreground">
                  {t('campaigns.strategy.removedByAssistant', {
                    what: removal.removed,
                  })}
                  <span className="text-xs text-secondary-foreground">
                    {t('campaigns.strategy.undoInThread')}
                  </span>
                </p>
              )}
              {accountsEnabled ? (
                // Outside the form field: the account choice is stored beside the
                // campaign rather than on it, and it writes `target_platforms`
                // itself through `commitPlatforms`.
                <AccountsControl
                  campaignId={campaign.id}
                  targetPlatforms={campaign.target_platforms}
                  onCommitPlatforms={commitPlatforms}
                />
              ) : (
                <FormField
                  control={form.control}
                  name="target_platforms"
                  render={({ field }) => (
                    <FormItem>
                      <PlatformsControl
                        value={field.value}
                        onChange={field.onChange}
                        onCommitPlatforms={commitPlatforms}
                        before={removal?.before}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </Card>

            {/* What it costs and what language it speaks: commitments too, and
              the reason they are last rather than on the settings page —
              budget is a spend the campaign is planned against, not a property
              of the record like its name. */}
            {!languageEnabled && (
              <Card title={t('campaigns.strategy.spend')} capped>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-5">
                  <FormField
                    control={form.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Budget</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="e.g. 5000"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Currency</FormLabel>
                        <FormControl>
                          <Input placeholder="USD" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="language"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Language</FormLabel>
                        <FormControl>
                          <Input placeholder="en" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </Card>
            )}

            {/* Last, because it is the half of Strategy this campaign shares
              with every other: the Foundation, which Strategy is for all
              campaigns. What it chooses from it first, then what it reads.
              Set apart from the cards above by space alone. */}
            <div className="mt-6">
              <FromTheWorkspace>
                {/* The same control the messaging card's fields defer to: with
                  Brand on, persona and tone are chosen here rather than
                  written above. */}
                <CampaignBrandCard campaignId={campaign.id} />
                {/* What this campaign is written in, then what it writes again
                  and again. Draws nothing with the `series` flag off. */}
                <CampaignSeriesCard campaign={campaign} />
              </FromTheWorkspace>
            </div>
          </PageColumns>
        </fieldset>
      </form>
      {languageEnabled && (
        <LanguageChangeDialog
          open={confirming !== null}
          campaignName={campaign.name}
          language={nativeLanguageName(
            languages.data?.languages,
            confirming?.language ?? form.getValues('language'),
          )}
          oldLanguage={nativeLanguageName(
            languages.data?.languages,
            campaign.language,
          )}
          preview={confirming?.preview ?? null}
          onConfirm={() => confirming?.resolve(true)}
          onCancel={() => confirming?.resolve(false)}
        />
      )}
    </Form>
  )
}
