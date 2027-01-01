import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface DocumentSheetProps {
  readonly title: string
  readonly status?: ReactNode | undefined
  /** One line under the title. */
  readonly note?: string | undefined
  readonly actions?: ReactNode | undefined
  readonly children: ReactNode
}

/**
 * The sheet that a stage works on: a dark head with the title of the document, and the document.
 * @riviere-role ui-design-system-primitive
 */
export function DocumentSheet({
  title,
  status,
  note,
  actions,
  children,
}: Readonly<DocumentSheetProps>): ReactElement {
  return (
    <div className="cad-sheet">
      <header className="cad-sheet-head px-8 py-6">
        <div className="cad-prose-measure mx-auto">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="font-head text-title leading-tight font-bold tracking-tight text-white">
              {title}
            </h2>
            {status}
          </div>
          {note === undefined ? null : (
            <p className="mt-2 text-subheading text-[var(--cad-navy-fg)]">{note}</p>
          )}
          {actions === undefined ? null : (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 empty:hidden">
              {actions}
            </div>
          )}
        </div>
      </header>
      <div className="px-8 py-8">
        <div className="cad-prose-measure mx-auto">{children}</div>
      </div>
    </div>
  )
}
