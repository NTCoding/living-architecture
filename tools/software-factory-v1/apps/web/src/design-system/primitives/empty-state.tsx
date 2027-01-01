import type { ReactElement, ReactNode } from 'react'
import { Panel } from './panel'

/** @riviere-role ui-design-system-primitive */
export interface EmptyStateProps {
  readonly title: string
  readonly description: string
  readonly action?: ReactNode | undefined
}

/** @riviere-role ui-design-system-primitive */
export function EmptyState({
  title,
  description,
  action,
}: Readonly<EmptyStateProps>): ReactElement {
  return (
    <Panel>
      <div className="mx-auto flex max-w-[460px] flex-col items-center gap-2 py-10 text-center">
        <h2 className="font-head text-heading font-bold text-[var(--cad-ink)]">{title}</h2>
        <p className="text-balance text-body text-[var(--cad-ink-2)]">{description}</p>
        {action === undefined ? null : <div className="pt-3">{action}</div>}
      </div>
    </Panel>
  )
}
