import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface DetailListItem {
  readonly label: string
  readonly value: ReactNode
}

/** @riviere-role ui-design-system-primitive */
export interface DetailListProps {
  readonly items: readonly DetailListItem[]
}

/**
 * Facts in a row. Every fact has its label above it, so no number stands on its own.
 * @riviere-role ui-design-system-primitive
 */
export function DetailList({ items }: Readonly<DetailListProps>): ReactElement {
  return (
    <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-small text-[var(--cad-ink-2)]">{item.label}</dt>
          <dd className="m-0 text-body font-medium text-[var(--cad-ink)]">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
