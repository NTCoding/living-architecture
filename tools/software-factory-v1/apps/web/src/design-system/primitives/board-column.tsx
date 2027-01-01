import { Children, type ReactElement, type ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface BoardColumnProps {
  readonly title: string
  /** What a column without cards says. */
  readonly emptyText: string
  /** The cards. */
  readonly children: ReactNode
}

/** @riviere-role ui-design-system-primitive */
export function BoardColumn({
  title,
  emptyText,
  children,
}: Readonly<BoardColumnProps>): ReactElement {
  const count = Children.count(children)
  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col rounded-cad bg-[var(--cad-column)] p-2"
    >
      <h2 className="flex items-center justify-between gap-2 px-2 pt-1.5 pb-3 text-body font-semibold text-[var(--cad-ink)]">
        <span>{title}</span>
        <span className="font-medium text-[var(--cad-ink-2)]">{count}</span>
      </h2>
      {count === 0 ? (
        <p className="rounded-cad border border-dashed border-[var(--cad-ink-3)] px-4 py-6 text-center text-small text-[var(--cad-ink-2)]">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-2.5">{children}</div>
      )}
    </section>
  )
}
