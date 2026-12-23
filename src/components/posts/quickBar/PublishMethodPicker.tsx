import {
  BellSimpleIcon,
  CaretDownIcon,
  LightningIcon,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { postStatusLabel } from '@/lib/postStatusLabel'
import {
  PUBLISH_METHOD_TARGET,
  type PublishMethod,
} from '@/lib/postStatusMachine'
import { cn } from '@/lib'
import { Mark, QuickBarTrigger } from './parts'

const PUBLISH_METHODS: PublishMethod[] = ['auto', 'manual']

/** Auto goes out by itself; manual is a reminder to post it yourself. */
const METHOD_ICON = { auto: LightningIcon, manual: BellSimpleIcon } as const

/**
 * Auto-publish vs manual. This is the one scheduling decision the status
 * machine can't hold — there is no field for it, the choice *is* which
 * status Schedule moves the post into — so it's made here, in the open,
 * rather than by picking between two identically-named menu entries.
 */
export function PublishMethodPicker({
  method,
  onChange,
  platformName,
  hasAccount,
  autoAllowed,
}: {
  method: PublishMethod
  onChange: (method: PublishMethod) => void
  platformName: string | null
  hasAccount: boolean
  /** The workspace allowlists this platform for auto-publishing. */
  autoAllowed: boolean
}) {
  const { t } = useTranslation()
  const Icon = METHOD_ICON[method]
  return (
    <DropdownMenu>
      <QuickBarTrigger label={t('posts.editor.settings.methodChange')}>
        <Mark>
          <Icon />
        </Mark>
        <span>{postStatusLabel(t, PUBLISH_METHOD_TARGET[method])}</span>
        <CaretDownIcon className="size-3 text-tertiary-foreground" />
      </QuickBarTrigger>
      <DropdownMenuContent align="start" className="max-w-[300px]">
        {PUBLISH_METHODS.map((m) => {
          // Auto is not offered where the workspace hasn't allowed it: the
          // schedule endpoint would route the post to manual regardless, so
          // presenting it as a choice would be a promise the server breaks.
          const blocked = m === 'auto' && !autoAllowed
          return (
            <DropdownMenuItem
              key={m}
              disabled={blocked}
              className="flex-col items-start gap-0.5"
              onSelect={() => {
                if (blocked) return
                onChange(m)
              }}
            >
              <span className={cn(m === method && 'font-medium')}>
                {postStatusLabel(t, PUBLISH_METHOD_TARGET[m])}
              </span>
              <span className="text-xs text-tertiary-foreground">
                {t(`posts.editor.settings.methodHint.${m}`)}
              </span>
              {blocked && (
                <span className="text-xs text-tertiary-foreground">
                  {platformName
                    ? t('posts.editor.settings.methodNotAllowed', {
                        platform: platformName,
                      })
                    : t('posts.editor.settings.methodNotAllowedUnnamed')}
                </span>
              )}
              {/* Auto needs a connected publisher; without one the server
                  routes it to manual anyway, so say that up front. */}
              {m === 'auto' && !blocked && !hasAccount && (
                <span className="text-xs text-warning">
                  {platformName
                    ? t('posts.editor.settings.methodNoAccount', {
                        platform: platformName,
                      })
                    : t('posts.editor.settings.methodNoAccountUnnamed')}
                </span>
              )}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
