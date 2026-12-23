import type { ReactNode } from 'react'
import folderEmptyImage from '@/assets/illustrations/folder-empty.webp'

type PageGridEmptyStateProps = {
  image?: string
  title: string
  subtitle?: string
  actions?: ReactNode
}

export function PageGridEmptyState({
  image = folderEmptyImage,
  title,
  subtitle,
  actions,
}: PageGridEmptyStateProps) {
  return (
    // flex-1/min-h-0 so the state still fills a flex-column page; grid and
    // block parents stretch it on their own. Without it the `relative` box
    // collapses to 0px and the absolute layer below escapes over the header.
    <div className={'relative flex-1 min-h-0'}>
      <div
        className={
          'absolute inset-0 bg-linear-to-b from-table-header to-background flex flex-col justify-center items-center'
        }
      >
        <div className="flex flex-col gap-5 justify-center items-center">
          <div className={'mb-5'}>
            {/* Decoration: the title says what the picture does. */}
            <img src={image} alt="" className="w-40 h-auto" />
          </div>
          <div className="text-tertiary-foreground text-center space-y-2">
            <div
              className={'text-2xl/8 text-foreground font-display font-medium'}
            >
              {title}
            </div>
            {subtitle && <div>{subtitle}</div>}
          </div>
          {actions && <div>{actions}</div>}
        </div>
      </div>
    </div>
  )
}
