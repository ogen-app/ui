import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import { Card, type CardAction } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { briefFieldNames, briefPosture } from '@/lib/campaignReadiness.ts'
import { useSettingsStore } from '@/stores/settingsStore.ts'
import { threadIdFor, useAssistantStore } from '@/stores/assistantStore.ts'
import type { Campaign } from '@/types/campaigns'
import type { StrategyFormValues } from './schema'

/**
 * What the campaign says — the brief, as the first card of the Strategy page.
 *
 * It was its own page until the drill-down gave the campaign a level of its
 * own, at which point Brief and Settings were two screens editing one row and
 * asking the same question from two directions: what the campaign is meant to
 * do. These four columns are the answer in words, and the cards below are the
 * same answer in numbers, so they are read and saved together.
 *
 * Fields come off the page's form through context rather than props, like the
 * Goal and Scheduling cards, so the header's single Save applies all of it.
 */
export function MessagingCard({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation()
  const form = useFormContext<StrategyFormValues>()
  const generateBrief = useGenerateBriefAction(campaign)

  return (
    <Card
      title={t('campaigns.strategy.messaging.title')}
      action={generateBrief}
      capped
    >
      {/* Single column, but the same row rhythm as the settings grids. */}
      <div className="grid grid-cols-1 gap-y-5">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t('campaigns.strategy.messaging.description')}
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder={t(
                    'campaigns.strategy.messaging.descriptionPlaceholder',
                  )}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="key_messages"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t('campaigns.strategy.messaging.keyMessages')}
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder={t(
                    'campaigns.strategy.messaging.keyMessagesPlaceholder',
                  )}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </Card>
  )
}

/**
 * The way to ask Ogen for the brief from the page that holds it (CON-156 §2).
 * Until this, the only route to `enrichBrief` was typing the request into the
 * assistant — undiscoverable from the one screen where it is the obvious thing
 * to want.
 *
 * It points the panel at the campaign's thread with the ask already written and
 * stops there, exactly like the overview's CTAs: the tool rewrites all four
 * fields, so the send stays the user's.
 *
 * Rendered inside the form's `fieldset`, so it disables itself for the length
 * of an assistant turn along with the fields it would rewrite.
 */
function useGenerateBriefAction(campaign: Campaign): CardAction {
  const { t } = useTranslation()
  const askFor = useAssistantStore((s) => s.askFor)
  const openRightPanel = useSettingsStore((s) => s.openRightPanel)
  // The ask names the fields still missing, so it must not ask for the two
  // that are no longer on the screen — the tool would write them and nothing
  // would show what changed.
  const posture = briefPosture(campaign)

  const ask = () => {
    openRightPanel('assistant')
    askFor(
      threadIdFor({ kind: 'campaign', campaignId: campaign.id }),
      instruction(t, posture),
    )
  }

  return {
    label:
      posture.state === 'complete'
        ? t('campaigns.strategy.messaging.improveBrief')
        : t('campaigns.strategy.messaging.generateBrief'),
    icon: 'ogen',
    onClick: ask,
  }
}

/**
 * The same button asks for three different things. Naming the gaps matters most
 * in the partial case: without them the assistant rewrites the fields the user
 * already filled in, which is not what "generate the rest" meant.
 */
function instruction(
  t: TFunction,
  { state, missing }: ReturnType<typeof briefPosture>,
): string {
  if (state === 'complete') {
    return t('campaigns.strategy.messaging.askImprove')
  }
  if (state === 'empty') {
    return t('campaigns.strategy.messaging.askWrite')
  }
  return t('campaigns.strategy.messaging.askFinish', {
    fields: briefFieldNames(t, missing),
  })
}
