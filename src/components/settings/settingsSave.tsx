import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useBlocker } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { FloppyDiskIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

import { isLeavingPage } from '@/lib/leavePage'
import { registerLeaveQuestion } from '@/lib/leaveQuestion'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { PageActionBar } from '@/components/page-primitives/PageActionBar'

/**
 * Settings pages have no per-row edit buttons — fields are edited inline and
 * the pending changes are applied together by one Save button. Each editable
 * field registers its dirtiness and a save callback here; the button shows up
 * as soon as anything is dirty.
 */

type SaveEntry = {
  /** There is something here for Save to send. */
  dirty: boolean
  /** There is something here to lose, whether or not Save would take it. */
  changed: boolean
  /** Persists the field's pending change; rejects on failure. */
  save: () => Promise<unknown>
}

type SettingsSaveState = {
  dirty: boolean
  saving: boolean
  saveAll: () => void
  register: (id: string, entry: SaveEntry) => void
  unregister: (id: string) => void
}

const SettingsSaveContext = createContext<SettingsSaveState | null>(null)

function useSettingsSave(): SettingsSaveState {
  const ctx = useContext(SettingsSaveContext)
  if (!ctx)
    throw new Error('useSettingsSave must be used inside SettingsSaveProvider')
  return ctx
}

export function SettingsSaveProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Record<string, SaveEntry>>({})
  const [saving, setSaving] = useState(false)

  const register = useCallback((id: string, entry: SaveEntry) => {
    setEntries((prev) => ({ ...prev, [id]: entry }))
  }, [])

  const unregister = useCallback((id: string) => {
    setEntries((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  const dirty = Object.values(entries).some((e) => e.dirty)
  const unsaved = Object.values(entries).some((e) => e.changed)
  const unsavedNow = useRef(unsaved)
  useLayoutEffect(() => {
    unsavedNow.current = unsaved
  }, [unsaved])
  const savingNow = useRef<Promise<void> | null>(null)

  const saveAll = useCallback(() => {
    const pending = Object.values(entries).filter((e) => e.dirty)
    if (pending.length === 0) return
    setSaving(true)
    // `allSettled`, and nothing done with the rejections: every registered
    // save writes through a mutation, and those report their own refusal with
    // the server's reason (CON-164). A second, vaguer "Unable to save
    // settings" on top of that would only bury the specific one.
    savingNow.current = Promise.allSettled(pending.map((e) => e.save())).then(
      () => {
        savingNow.current = null
        setSaving(false)
      },
    )
  }, [entries])

  // A save on its way is waited for: what it covers is nothing to ask about,
  // and what it doesn't, or a refusal, still is.
  const leavesUnsaved = useCallback(async () => {
    if (savingNow.current) {
      await savingNow.current
      // Past the render that marks the saved fields clean.
      await new Promise((resolve) => setTimeout(resolve))
    }
    return unsavedNow.current
  }, [])

  return (
    <SettingsSaveContext.Provider
      value={{ dirty, saving, saveAll, register, unregister }}
    >
      {children}
      <LeaveGuard unsaved={unsaved} leavesUnsaved={leavesUnsaved} />
    </SettingsSaveContext.Provider>
  )
}

/**
 * Asks before the pending edits go. They exist nowhere but on this page until
 * Save is pressed, so leaving with some drops them.
 *
 * A change of address within the page is not leaving it: the help panel and
 * the reconnect links move the hash and the search under it.
 */
function LeaveGuard({
  unsaved,
  leavesUnsaved,
}: {
  unsaved: boolean
  leavesUnsaved: () => Promise<boolean>
}) {
  const { t } = useTranslation()
  const leave = useBlocker({
    shouldBlockFn: async ({ current, next }) =>
      current.pathname !== next.pathname && (await leavesUnsaved()),
    enableBeforeUnload: () => unsaved && !isLeavingPage(),
    withResolver: true,
  })
  // The other way it is asked: by a move that waits on the answer.
  const [asked, setAsked] = useState<((leaves: boolean) => void) | null>(null)
  useEffect(
    () =>
      registerLeaveQuestion(async () => {
        if (!(await leavesUnsaved())) return true
        return new Promise<boolean>((resolve) => setAsked(() => resolve))
      }),
    [leavesUnsaved],
  )
  const answer = (leaves: boolean) => {
    if (asked) {
      asked(leaves)
      setAsked(null)
      leave.reset?.()
    } else if (leaves) leave.proceed?.()
    else leave.reset?.()
  }
  const stay = () => answer(false)
  return (
    <ModalContainer
      isOpen={asked !== null || leave.status === 'blocked'}
      onClose={stay}
      title={t('common.unsaved.title')}
      size="small"
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm">{t('common.unsaved.body')}</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={stay}>
            {t('common.unsaved.stay')}
          </Button>
          <Button
            type="button"
            variant="destructiveInverted"
            onClick={() => answer(true)}
          >
            {t('common.unsaved.discard')}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/**
 * Registers one editable settings field. Call with the field's current
 * dirtiness and a save callback; both may change on every render. `changed`
 * is for a field that can hold an edit Save won't take, such as an emptied
 * name: nothing to save, but still something to ask about.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useRegisterSettingsSave(
  id: string,
  dirty: boolean,
  save: () => Promise<unknown>,
  changed: boolean = dirty,
) {
  const { register, unregister } = useSettingsSave()
  useEffect(() => {
    register(id, { dirty, save, changed })
  }, [id, dirty, save, changed, register])
  useEffect(() => () => unregister(id), [id, unregister])
}

/**
 * The page's commit, on the bottom panel — hidden until some registered field
 * is dirty.
 *
 * It used to appear and disappear in the top-right corner as you typed, which
 * made the header jitter and put a commit next to whatever else that corner
 * held. Down here it is the only thing on its surface, and appearing *is* the
 * status: no bar means nothing to save.
 *
 * Needs a positioned ancestor that is the content column, not the page's
 * scroller — see `PageActionBar`. Pages using it must also leave
 * `PAGE_ACTION_BAR_INSET` at the bottom of their content.
 */
export function SettingsSaveBar() {
  const { t } = useTranslation()
  const { dirty, saving, saveAll } = useSettingsSave()
  if (!dirty && !saving) return null
  return (
    <PageActionBar>
      <Button
        type="button"
        variant="defaultInverted"
        size="sm"
        onClick={saveAll}
        loading={saving}
      >
        <HugeiconsIcon icon={FloppyDiskIcon} strokeWidth={1.5} />
        <span>{t('common.save')}</span>
      </Button>
    </PageActionBar>
  )
}
