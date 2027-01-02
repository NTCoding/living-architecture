import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface DataTableRow {
  readonly key: string
  readonly primary: ReactNode
  readonly secondary?: ReactNode | undefined
  readonly onClick?: (() => void) | undefined
}

/** @riviere-role ui-design-system-primitive */
export interface DataTableProps {
  readonly headerLeft: ReactNode
  readonly headerRight?: ReactNode | undefined
  readonly rows: readonly DataTableRow[]
}

/** @riviere-role ui-design-system-primitive */
export function DataTable({
  headerLeft,
  headerRight,
  rows,
}: Readonly<DataTableProps>): ReactElement {
  return (
    <div className="mb-3 overflow-hidden rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)]">
      <div className="flex items-center justify-between border-b border-[var(--cad-line-soft)] bg-[var(--cad-glass)] px-3.5 py-2 font-mono text-[11px] font-semibold">
        <span>{headerLeft}</span>
        {headerRight === undefined ? null : <span>{headerRight}</span>}
      </div>
      <div>
        {rows.map((row) => {
          const secondarySlot =
            row.secondary === undefined ? null : (
              <span className="max-w-[50%] shrink-0">{row.secondary}</span>
            )
          if (row.onClick === undefined) {
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 border-b border-[var(--cad-line-soft)] px-3.5 py-2.5 text-[12.5px] last:border-b-0"
              >
                <span className="min-w-0">{row.primary}</span>
                {secondarySlot}
              </div>
            )
          }
          return (
            <button
              key={row.key}
              type="button"
              onClick={row.onClick}
              className="flex w-full cursor-pointer items-center justify-between gap-3 border-b border-[var(--cad-line-soft)] px-3.5 py-2.5 text-left text-[12.5px] last:border-b-0 hover:bg-[var(--cad-glass)]"
            >
              <span className="min-w-0">{row.primary}</span>
              {secondarySlot}
            </button>
          )
        })}
      </div>
    </div>
  )
}
