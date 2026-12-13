import { useState, type ReactNode } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { Icon } from '@phosphor-icons/react'
import {
  AppWindowIcon,
  ArrowLeftIcon,
  BrowserIcon,
  ClockCounterClockwiseIcon,
  FileTextIcon,
  FolderIcon,
  TagIcon,
  WarningIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useWorkspace } from '@/hooks/useWorkspaces'
import { useCampaign } from '@/hooks/useCampaigns'
import {
  browserName,
  postIdOf,
  recentConsoleErrors,
  type FeedbackSwitches,
} from '@/lib/feedbackContext'
import { campaignIdOf } from '@/lib/shortcuts'
import { counted } from '@/lib/intl'

/**
 * "What's sent with it" (board 2B): every piece of context, the locked ones
 * marked Always and the rest switchable for this message. Done keeps the
 * choices; Back to the form leaves them as they were.
 */
export function WhatsSent({
  switches,
  onDone,
  onBack,
}: {
  switches: FeedbackSwitches
  onDone: (switches: FeedbackSwitches) => void
  onBack: () => void
}) {
  const { t } = useTranslation()
  const [choice, setChoice] = useState(switches)
  // The screen behind the sheet, followed as the tester moves: what is
  // listed is what Send will read.
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [env] = useState(() => ({
    errors: recentConsoleErrors().length,
    browser: browserName(navigator.userAgent),
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
  }))
  const here = {
    ...env,
    pathname,
    campaignId: campaignIdOf(pathname),
    postId: postIdOf(pathname),
  }
  const workspace = useWorkspace()
  const version = import.meta.env.VITE_APP_RELEASE

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="flex w-fit items-center gap-1.5 text-sm text-secondary-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeftIcon className="size-4" />
        {t('feedback.whatsSent.back')}
      </button>
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-medium">
          {t('feedback.whatsSent.title')}
        </h3>
        <p className="text-sm text-tertiary-foreground">
          {t('feedback.whatsSent.intro')}
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-quaternary rounded-lg border border-quaternary">
        <Row icon={AppWindowIcon} label={t('feedback.whatsSent.screen')}>
          {here.pathname}
        </Row>
        <Row icon={FolderIcon} label={t('feedback.whatsSent.workspace')}>
          {workspace?.name}
          {here.campaignId && <CampaignName id={here.campaignId} />}
        </Row>
        <Row icon={TagIcon} label={t('feedback.whatsSent.version')}>
          {version || t('feedback.whatsSent.versionDev')}
        </Row>
        <Row icon={BrowserIcon} label={t('feedback.whatsSent.browser')}>
          {[here.browser, here.viewport].filter(Boolean).join(' · ')}
        </Row>
        <Row
          icon={FileTextIcon}
          label={t('feedback.whatsSent.post')}
          value={here.postId ? undefined : t('feedback.whatsSent.postNone')}
          on={here.postId ? choice.includePost : undefined}
          onChange={(includePost) => setChoice({ ...choice, includePost })}
        />
        <Row
          icon={WarningIcon}
          label={t('feedback.whatsSent.errors')}
          value={
            here.errors > 0
              ? t('feedback.whatsSent.errorsCount', counted(here.errors))
              : t('feedback.whatsSent.errorsNone')
          }
          on={choice.includeErrors}
          onChange={(includeErrors) => setChoice({ ...choice, includeErrors })}
        />
        <Row
          icon={ClockCounterClockwiseIcon}
          label={t('feedback.whatsSent.actions')}
          value={t('feedback.whatsSent.actionsValue')}
          on={choice.includeRecentActions}
          onChange={(includeRecentActions) =>
            setChoice({ ...choice, includeRecentActions })
          }
        />
      </ul>
      <div>
        <Button
          type="button"
          size="sm"
          variant="defaultInverted"
          onClick={() => onDone(choice)}
        >
          {t('feedback.whatsSent.done')}
        </Button>
      </div>
    </div>
  )
}

function CampaignName({ id }: { id: string }) {
  const { data } = useCampaign(id)
  return data?.name ? <> · {data.name}</> : null
}

/**
 * One piece of context: locked (Always) without `onChange`; a switch with
 * it, or nothing when there is nothing to switch (`on` absent: no post).
 */
function Row({
  icon: RowIcon,
  label,
  value,
  children,
  on,
  onChange,
}: {
  icon: Icon
  label: string
  value?: string
  children?: ReactNode
  on?: boolean
  onChange?: (on: boolean) => void
}) {
  const { t } = useTranslation()
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <RowIcon className="size-5 shrink-0 text-tertiary-foreground" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm">{label}</span>
        <span className="truncate text-xs text-tertiary-foreground">
          {value ?? children}
        </span>
      </div>
      {!onChange ? (
        <span className="text-xs text-tertiary-foreground">
          {t('feedback.whatsSent.always')}
        </span>
      ) : on === undefined ? null : (
        <Switch checked={on} onCheckedChange={onChange} aria-label={label} />
      )}
    </li>
  )
}
