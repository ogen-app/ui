import { useEffect } from 'react'
import { useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ModalContainer } from '@/components/ui/modal'
import {
  InviteForm,
  LinkReady,
  WhoSignsIn,
} from '@/components/workspace-settings/ConnectInviteSteps'
import { ConnectInvitesSection } from '@/components/workspace-settings/ConnectInvitesSection'
import { ConnectPlatformsSection } from '@/components/workspace-settings/ConnectPlatformsSection'
import { PlatformsSection } from '@/components/workspace-settings/PlatformsSection'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { toast } from '@/stores/toastStore'

/** Types a value into the field a label names, the way React hears it. */
function fill(label: string, value: string) {
  const labelEl = [...document.querySelectorAll('label')].find(
    (l) => l.textContent?.trim() === label,
  )
  const el = labelEl?.htmlFor
    ? (document.getElementById(labelEl.htmlFor) as
        HTMLInputElement | HTMLTextAreaElement | null)
    : null
  if (!el) return
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

const NOTE =
  'Hi Anna, could you connect the Bloom Coffee LinkedIn page? It takes about a minute, and you won’t need an Ogen account.'

function ConnectLinksHarness() {
  const { t } = useTranslation()
  const { state = 'sent-links' } = useSearch({
    from: '/design/connect-links/',
  }) as { state?: string }
  const views = usePlatformViews()
  const linkedin = views.find((v) => v.info.zernioId === 'linkedin')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (state === 'form' || state === 'form-conflict') {
        fill('Their name', 'Anna Kovalenko')
        fill('Their email', 'anna@bloomcoffee.com')
        fill('Note (optional)', NOTE)
        if (state === 'form-conflict') {
          window.setTimeout(() => {
            ;(
              document.querySelector(
                'button[type="submit"]',
              ) as HTMLButtonElement | null
            )?.click()
          }, 200)
        }
      }
      if (state === 'sent-links-menu') {
        const trigger = document.querySelector(
          '[aria-label^="More for the link"]',
        ) as HTMLElement | null
        trigger?.dispatchEvent(
          new PointerEvent('pointerdown', { bubbles: true, button: 0 }),
        )
      }
      if (state === 'toast') {
        toast.success(
          t('workspaceSettings.connectLinks.toast.connectedTitle', {
            account: 'Bloom Coffee',
          }),
          {
            description: t(
              'workspaceSettings.connectLinks.toast.connectedBody',
              { name: 'Anna Kovalenko', platform: 'LinkedIn' },
            ),
            duration: 600_000,
          },
        )
      }
    }, 600)
    return () => window.clearTimeout(timer)
  }, [state, linkedin, t])

  const modal = (title: string, body: React.ReactNode) => (
    <ModalContainer isOpen onClose={() => {}} title={title} size="default">
      {body}
    </ModalContainer>
  )

  // Phone-width frames of the public pages: an iframe is its own 390px
  // viewport, so the pages' breakpoints answer as on a phone.
  if (state.startsWith('phones')) {
    const sets: Record<string, [string, string][]> = {
      'phones-start': [
        ['Landing', '/connect/tok/?design=1'],
        ['Reconnect landing', '/connect/recon/?design=1'],
        ['Picker', '/connect/tok/choose/?c=s1&design=1'],
      ],
      'phones-end': [
        ['Connected', '/connect/done/done/?design=1'],
        ['Already connected', '/connect/already/done/?design=1'],
        ['No longer works', '/connect/dead/?design=1'],
        ['No page shared', '/connect/tok/?error=permission&design=1'],
      ],
      'phones-errors': [
        ['Wrong account', '/connect/recon/?error=wrong_account&design=1'],
        ['Couldn’t reach LinkedIn', '/connect/tok/?error=upstream&design=1'],
        ['Workspace full', '/connect/tok/?error=limit_reached&design=1'],
      ],
    }
    return (
      <div className="flex min-h-screen gap-6 bg-background p-6">
        {(sets[state] ?? []).map(([label, src]) => (
          <figure key={src} className="m-0 flex flex-col gap-2">
            <figcaption className="text-sm font-medium">{label}</figcaption>
            <iframe
              title={label}
              src={src}
              width={390}
              height={844}
              className="border border-border bg-primary"
            />
          </figure>
        ))}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
        {(state === 'sent-links' ||
          state === 'sent-links-menu' ||
          state === 'details' ||
          state === 'toast') && (
          <>
            <ConnectPlatformsSection />
            <ConnectInvitesSection
              openLink={state === 'details' ? 'inv-done' : undefined}
              onViewAccount={() => {}}
            />
          </>
        )}
        {state === 'platforms' && <PlatformsSection />}
      </div>
      {linkedin &&
        state === 'chooser' &&
        modal(
          t('workspaceSettings.connect.modalTitle', { platform: 'LinkedIn' }),
          <WhoSignsIn
            view={linkedin}
            views={views}
            onSelf={() => {}}
            onLink={() => {}}
            onCancel={() => {}}
          />,
        )}
      {state === 'chooser-any' &&
        modal(
          t('workspaceSettings.connectLinks.chooser.titleAny'),
          <WhoSignsIn
            view={null}
            views={views}
            onSelf={() => {}}
            onLink={() => {}}
            onCancel={() => {}}
          />,
        )}
      {linkedin &&
        (state === 'form' || state === 'form-conflict') &&
        modal(
          t('workspaceSettings.connectLinks.form.title', {
            platform: 'LinkedIn',
          }),
          <InviteForm
            draft={{}}
            view={linkedin}
            onBack={() => {}}
            onCancel={() => {}}
            onCreated={() => {}}
            onUpgrade={() => {}}
          />,
        )}
      {linkedin &&
        state === 'ask-owner' &&
        modal(
          t('workspaceSettings.connectLinks.form.reconnectTitle'),
          <InviteForm
            draft={{
              reconnect: { id: 'acc-roastery', name: 'Bloom Roastery' },
            }}
            view={linkedin}
            onCancel={() => {}}
            onCreated={() => {}}
            onUpgrade={() => {}}
          />,
        )}
      {state === 'ready' &&
        modal(
          t('workspaceSettings.connectLinks.ready.title'),
          <LinkReady
            created={{
              url: 'https://app.getogen.com/connect/k7Hq2mXw9pLs',
              invite: {
                id: 'inv-anna',
                platform: 'linkedin',
                kind: 'connect',
                reconnectAccount: null,
                recipientName: 'Anna Kovalenko',
                recipientEmail: 'anna@bloomcoffee.com',
                note: NOTE,
                status: 'pending',
                lastErrorCode: '',
                emailStatus: 'sent',
                createdBy: { id: 'u', name: 'Dana Reyes' },
                createdAt: new Date().toISOString(),
                expiresAt: '2026-12-31T16:20:00Z',
                openedAt: null,
                usedAt: null,
                account: null,
              },
            }}
            onDone={() => {}}
          />,
        )}
    </div>
  )
}

export default ConnectLinksHarness
