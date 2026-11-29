import type { ReactElement, ReactNode } from 'react'
import { GlassPanel } from './glass-panel'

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
    <GlassPanel elevated padding="md">
      <div className="flex flex-col items-start gap-2 py-4">
        <h3 className="font-[var(--cad-font-head)] text-[14px] font-bold text-[var(--cad-ink)]">
          {title}
        </h3>
        <p className="text-[12.5px] text-[var(--cad-ink-2)]">{description}</p>
        {action === undefined ? null : <div className="pt-1">{action}</div>}
      </div>
    </GlassPanel>
  )
}
