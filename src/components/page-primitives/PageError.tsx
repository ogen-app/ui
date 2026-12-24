import { useTranslation } from 'react-i18next'
import { PageStatusFooter } from '@/components/page-primitives/PageStatusFooter.tsx'
import type { ReactNode } from 'react'

type PageErrorProps = {
  children?: ReactNode
  header?: string
  subHeader?: string
  message?: ReactNode
  action?: ReactNode
  errorType?: string
}

export function PageError({
  children,
  subHeader,
  header,
  message,
  action,
  errorType,
}: PageErrorProps) {
  const { t } = useTranslation()
  return (
    <div
      className={
        'h-full w-full overflow-hidden flex flex-col items-stretch gap-0'
      }
    >
      <div className="flex-1 flex h-0 items-center justify-center gap-4">
        {children ?? (
          <div className="flex flex-col gap-4 items-center justify-stretch max-w-xl px-4">
            <span className="text-xs leading-4 font-medium font-sans tracking-[0.03em] text-tertiary-foreground">
              {subHeader ?? t('errors.generic.type')}
            </span>
            <span className="text-[2rem] leading-[46px] font-medium font-display tracking-tight">
              {header ?? t('errors.generic.title')}
            </span>
            {/* A step up from the 14px/tertiary we use for asides elsewhere.
                On a page with nothing else to read, this sentence is the whole
                explanation, and at that size and weight it was closer to a
                watermark than to copy. */}
            <p className="text-base leading-7 text-secondary-foreground">
              {message ?? t('errors.generic.message')}
            </p>
            {action && <div className="mt-4">{action}</div>}
          </div>
        )}
      </div>
      <PageStatusFooter message={errorType ?? t('errors.generic.type')} />
    </div>
  )
}
