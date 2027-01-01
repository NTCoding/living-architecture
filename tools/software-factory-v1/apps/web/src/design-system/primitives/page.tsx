import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface PageProps {
  readonly title: ReactNode
  /** One line that says what the person can do here. */
  readonly description?: string | undefined
  /** The way back to the page that lists this one. */
  readonly back?: ReactNode | undefined
  /** The state of the thing on the page, beside its title. */
  readonly status?: ReactNode | undefined
  readonly actions?: ReactNode | undefined
  /** Facts about the thing on the page, under its title. */
  readonly details?: ReactNode | undefined
  readonly children: ReactNode
}

/**
 * Every page is a white head with its title, and the work on the canvas under it.
 * @riviere-role ui-design-system-primitive
 */
export function Page({
  title,
  description,
  back,
  status,
  actions,
  details,
  children,
}: Readonly<PageProps>): ReactElement {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-[var(--cad-line)] bg-white px-6 py-5">
        {back === undefined ? null : <div className="mb-2 text-body">{back}</div>}
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-head text-title font-bold tracking-tight text-[var(--cad-ink)]">
                {title}
              </h1>
              {status}
            </div>
            {description === undefined ? null : (
              <p className="mt-1 text-body text-[var(--cad-ink-2)]">{description}</p>
            )}
          </div>
          {actions === undefined ? null : (
            <div className="flex flex-wrap items-center gap-3">{actions}</div>
          )}
        </div>
        {details}
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-5 p-6">{children}</div>
    </div>
  )
}
