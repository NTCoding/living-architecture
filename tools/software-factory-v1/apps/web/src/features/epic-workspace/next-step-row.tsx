import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-component */
export interface NextStepRowProps {
  readonly title: string
  readonly text: ReactNode
  readonly action?: ReactNode | undefined
}

/**
 * One thing that the person can do next, with its button beside it.
 * @riviere-role ui-component
 */
export function NextStepRow({ title, text, action }: Readonly<NextStepRowProps>): ReactElement {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-[var(--cad-line)] px-6 py-5">
      <div className="min-w-0 flex-1 basis-80 text-body text-[var(--cad-ink)]">
        <h3 className="text-subheading font-semibold">{title}</h3>
        <p className="text-[var(--cad-ink-2)]">{text}</p>
      </div>
      {action}
    </li>
  )
}
