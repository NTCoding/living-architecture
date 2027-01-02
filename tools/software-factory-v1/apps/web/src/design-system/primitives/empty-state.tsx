import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface EmptyStateProps {
  readonly title: string
  readonly description?: string | undefined
  readonly action?: ReactNode | undefined
}

/**
 * Says that there is nothing to list. Its dashed outline without a surface sets it apart from a card.
 * @riviere-role ui-design-system-primitive
 */
export function EmptyState({
  title,
  description,
  action,
}: Readonly<EmptyStateProps>): ReactElement {
  return (
    <div className="flex flex-col items-center gap-1 rounded-cad border border-dashed border-[var(--cad-ink-2)] px-4 py-5 text-center">
      <h3 className="text-[13px] font-semibold text-[var(--cad-ink)]">{title}</h3>
      {description === undefined ? null : (
        <p className="text-[12.5px] text-[var(--cad-ink)]">{description}</p>
      )}
      {action === undefined ? null : <div className="pt-2">{action}</div>}
    </div>
  )
}
