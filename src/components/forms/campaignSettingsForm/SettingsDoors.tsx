import { Link, type LinkProps } from '@tanstack/react-router'
import { ArrowRightIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

/**
 * The ways across from a campaign's settings to the settings that live
 * elsewhere, in the column beside its cards.
 *
 * The rail's Settings row follows the campaign filter, so with a campaign
 * chosen it only ever leads here — and much of what a user comes looking for
 * is not on this page. The plan the campaign runs on (dates, goal, channels,
 * voice) is its Strategy, a rail row the word "settings" does not suggest;
 * the accounts, people and plan are the workspace's, one level up, whose only
 * other route is the workspace menu at the top of the rail, which nobody
 * reads as "settings".
 */
export function SettingsDoors({ campaignId }: { campaignId: string }) {
  return (
    <>
      <Door
        copy="strategy"
        link={{ to: '/campaigns/$campaignId/strategy', params: { campaignId } }}
      />
      <Door copy="workspace" link={{ to: '/workspace-settings' }} />
    </>
  )
}

function Door({
  copy,
  link,
}: {
  copy: 'strategy' | 'workspace'
  link: Pick<LinkProps, 'to' | 'params'>
}) {
  const { t } = useTranslation()
  return (
    <Card title={t(`campaigns.settings.${copy}.title`)}>
      <div className="flex flex-col items-start gap-4">
        <p className="text-sm text-foreground">
          {t(`campaigns.settings.${copy}.body`)}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link {...link}>
            {t(`campaigns.settings.${copy}.open`)}
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      </div>
    </Card>
  )
}
