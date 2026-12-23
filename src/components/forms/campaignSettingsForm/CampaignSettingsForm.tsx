import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { Input } from '@/components/ui/input'
import { TagsInput } from '@/components/ui/tags-input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { campaignKey, useUpdateCampaign } from '@/hooks/useCampaigns'
import { useQueryClient } from '@tanstack/react-query'
import {
  selectCampaignRunning,
  useAssistantStore,
} from '@/stores/assistantStore'
import { Card } from '@/components/ui/card'
import { useRegisterSettingsSave } from '@/components/settings/settingsSave'
import { campaignToPayload } from '@/lib/campaignPayload'
import { cleanCampaignOptions, linkProblem } from '@/lib/pinterest'
import { linkProblemText } from '@/components/pinterest/pinRules'
import { toast } from '@/stores/toastStore'
import { PageColumns } from '@/components/page-primitives/PageColumns'
import { CampaignDangerZone } from './CampaignDangerZone'
import { WorkspaceSettingsDoor } from './WorkspaceSettingsDoor'
import { CampaignPinterestCard } from '@/components/pinterest/CampaignPinterestCard'
import { registerPendingSave } from '@/lib/pendingSaves'
import type { Campaign, CampaignPlatformOptions } from '@/types/campaigns'

/**
 * The record's own fields — what the campaign is filed as, not what it is for.
 */
const settingsSchema = z.object({
  name: z.string(),
  tag_ids: z.array(z.string()),
  /**
   * Each target platform's options, by platform id — today the Pinterest
   * card's boards and link (CON-591), edited here and written with the rest.
   */
  platform_options: z.record(
    z.string(),
    z.object({
      default_boards: z.record(z.string(), z.string()).optional(),
      default_link: z.string().optional(),
    }),
  ),
})

type SettingsFormValues = z.infer<typeof settingsSchema>

/** The campaign's per-platform options, as the form edits them. */
function platformOptionsOf(
  campaign: Campaign,
): SettingsFormValues['platform_options'] {
  return Object.fromEntries(
    campaign.target_platforms.map((tp) => [tp.id, tp.options ?? {}]),
  )
}

/** The form's values for a campaign as the server holds it. */
function settingsDefaultValues(campaign: Campaign): SettingsFormValues {
  return {
    name: campaign.name,
    tag_ids: campaign.tag_ids ?? [],
    platform_options: platformOptionsOf(campaign),
  }
}

/** Two options blocks say the same thing once stored. */
function sameOptions(
  a: CampaignPlatformOptions | undefined,
  b: CampaignPlatformOptions | undefined,
): boolean {
  return (
    JSON.stringify(cleanCampaignOptions(a) ?? {}) ===
    JSON.stringify(cleanCampaignOptions(b) ?? {})
  )
}

type Props = {
  campaign: Campaign
}

/**
 * Campaign settings — what you do *to* the campaign.
 *
 * **Why so little is here.** Everything that says what the campaign is meant
 * to achieve — its messaging, window, type, post goal, schedule, channels and
 * budget — moved to Strategy, which is a section of the campaign rather than a
 * utility. What is left is the record: what it is called, how it is filed, and
 * the two ways to stop it existing. That is the same kind of thing the
 * workspace's own settings hold, which is why this page answers to the same
 * gear in the rail's footer at both levels.
 *
 * The name is here rather than on Strategy on purpose. Renaming is the one
 * edit that changes nothing about what the campaign does — every other screen
 * would still plan, generate and schedule identically — so it belongs with
 * archive and delete, beside the other operations on the row.
 *
 * Both ways to stop the campaign live in `CampaignDangerZone` — archive and
 * delete side by side, each behind its own modal (CON-156's drawer rework
 * decided that arrangement, and this page inherits it rather than relitigating
 * where archive belongs).
 */
export function CampaignSettingsForm({ campaign }: Props) {
  const { t } = useTranslation()
  const form = useForm<SettingsFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(settingsSchema as any),
    defaultValues: settingsDefaultValues(campaign),
  })

  // No autosave here: edits mark the page dirty and are applied by the
  // header's Save button (settingsSave context), like the strategy page.
  const { isDirty } = form.formState
  const qc = useQueryClient()
  const { mutateAsync: updateCampaign } = useUpdateCampaign()
  // Like Strategy, the page doesn't save while an assistant turn on the
  // campaign runs: the turn rewrites the campaign, and a PUT landing after it
  // would put the older fields back. The Save bar hides meanwhile.
  const assistantRunning = useAssistantStore(selectCampaignRunning(campaign.id))
  // The newest campaign: the cache — which every save here updates with the
  // server's answer — or the prop. Read at a save's own turn, never captured.
  const latestCampaign = useCallback(
    () => qc.getQueryData<Campaign>(campaignKey(campaign.id)) ?? campaign,
    [qc, campaign],
  )

  // The last save started. Saves run one at a time, each after the one before
  // it, from every way in — the Save bar, a flush before an assistant turn, a
  // reconnect — so two PUTs of this page are never in flight together.
  const inFlight = useRef<Promise<void> | null>(null)

  // What the fields held when the campaign was last loaded or saved — this
  // page's own record of it. `formState.isDirty` and `.defaultValues` read
  // outside a render can still be the ones from before a save landed, and a
  // flush deciding on them would send a second PUT.
  const baseline = useRef<SettingsFormValues>(settingsDefaultValues(campaign))
  const rebase = useCallback(
    (values: SettingsFormValues) => {
      baseline.current = values
      form.reset(values)
    },
    [form],
  )
  const unsaved = useCallback(
    () => JSON.stringify(form.getValues()) !== JSON.stringify(baseline.current),
    [form],
  )

  const write = useCallback(async () => {
    if (!unsaved()) return
    if (selectCampaignRunning(campaign.id)(useAssistantStore.getState())) return
    const v = form.getValues()
    const loaded = baseline.current.platform_options
    // Only what the user changed here is written over the campaign's
    // options; every other platform keeps what the campaign holds now, so a
    // save of the name can't restore an older board or link.
    const edited = new Set(
      Object.keys(v.platform_options).filter(
        (id) =>
          !sameOptions(
            v.platform_options[id],
            loaded[id] as CampaignPlatformOptions | undefined,
          ),
      ),
    )
    // A link the server would refuse is said here, before anything is sent;
    // the form stays dirty so it can be fixed and saved.
    for (const id of edited) {
      const problem = linkProblem(v.platform_options[id]?.default_link ?? '')
      if (problem) {
        toast.error(t('pinterest.campaign.failed'), {
          description: linkProblemText(t, problem),
        })
        throw new Error('invalid campaign link')
      }
    }
    const base = latestCampaign()
    const payload = campaignToPayload(base, {
      // A blank name would leave the campaign with no handle anywhere it is
      // listed; the space is what the server accepts as "untitled".
      name: v.name.trim() === '' ? ' ' : v.name,
      tag_ids: v.tag_ids,
      target_platforms: base.target_platforms.map((tp) =>
        edited.has(tp.id)
          ? { ...tp, options: cleanCampaignOptions(v.platform_options[tp.id]) }
          : tp,
      ),
    })
    const saved = await updateCampaign({ id: campaign.id, payload })
    qc.setQueryData<Campaign>(campaignKey(campaign.id), saved)
    // Re-baseline on what was just saved. Anything typed while it was on its
    // way is put back as an unsaved change, so the next save sends it.
    const now = form.getValues()
    rebase(v)
    for (const key of ['name', 'tag_ids', 'platform_options'] as const) {
      if (JSON.stringify(now[key]) !== JSON.stringify(v[key]))
        form.setValue(key, now[key], { shouldDirty: true })
    }
  }, [
    campaign.id,
    form,
    latestCampaign,
    qc,
    rebase,
    t,
    unsaved,
    updateCampaign,
  ])

  const save = useCallback(() => {
    const before = inFlight.current
    const run = (async () => {
      if (before) await before.catch(() => {})
      await write()
    })()
    inFlight.current = run
    void run
      .finally(() => {
        if (inFlight.current === run) inFlight.current = null
      })
      .catch(() => {})
    return run
  }, [write])
  useRegisterSettingsSave(
    'campaign-settings',
    isDirty && !assistantRunning,
    save,
    isDirty,
  )

  // An assistant turn on this campaign waits for this page, as it does for
  // Strategy: every save on its way lands first — one started while waiting
  // too — and unsaved edits are saved, so the turn's write is never followed
  // by an older PUT. A save that is refused (a bad link) isn't retried here.
  const flush = useCallback(async () => {
    const settle = async () => {
      while (inFlight.current) await inFlight.current.catch(() => {})
    }
    await settle()
    if (unsaved()) await save().catch(() => {})
    await settle()
  }, [save, unsaved])
  useEffect(() => registerPendingSave(campaign.id, flush), [campaign.id, flush])

  // Adopt whatever the server holds whenever it changes and there is nothing
  // of the user's to lose — a board picked in another tab, an assistant's
  // rename — so the form never shows, or saves, an older campaign.
  useEffect(() => {
    if (!unsaved()) rebase(settingsDefaultValues(campaign))
  }, [campaign, rebase, unsaved])

  return (
    <Form {...form}>
      <form noValidate autoComplete="off">
        {/* The workspace's settings beside the campaign's: with a campaign
            chosen, the rail's Settings row only leads here. */}
        <PageColumns aside={<WorkspaceSettingsDoor />}>
          <Card title={t('campaigns.settings.record')} capped>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-5">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="lg:col-span-2">
                    <FormLabel>{t('campaigns.create.name')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        name="campaign-name"
                        autoComplete="off"
                        placeholder={t('campaigns.create.namePlaceholder')}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tag_ids"
                render={({ field }) => (
                  <FormItem className="lg:col-span-2">
                    <FormLabel>{t('campaigns.settings.tags')}</FormLabel>
                    <TagsInput value={field.value} onChange={field.onChange} />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Card>

          {/* The campaign's defaults for its pins (CON-591), saved by the
              header's Save with the rest of the record. */}
          <FormField
            control={form.control}
            name="platform_options"
            render={({ field }) => (
              <CampaignPinterestCard
                campaign={campaign}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          <CampaignDangerZone campaign={campaign} />
        </PageColumns>
      </form>
    </Form>
  )
}
