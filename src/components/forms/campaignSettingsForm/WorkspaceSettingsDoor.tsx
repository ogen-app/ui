import { Link } from '@tanstack/react-router'
import { ArrowRightIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

/**
 * The way across from a campaign's settings to the workspace's.
 *
 * The rail's Settings row follows the campaign filter, so with a campaign
 * chosen it only ever leads here — and the accounts, people and plan a user
 * comes looking for are the workspace's, one level up. Without this card the
 * only route was the workspace menu at the top of the rail, which nobody
 * reads as "settings".
 */
export function WorkspaceSettingsDoor() {
  const { t } = useTranslation()
  return (
    <Card title={t('campaigns.settings.workspace.title')}>
      <div className="flex flex-col items-start gap-4">
        <p className="text-sm text-foreground">
          {t('campaigns.settings.workspace.body')}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link to="/workspace-settings">
            {t('campaigns.settings.workspace.open')}
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      </div>
    </Card>
  )
}
