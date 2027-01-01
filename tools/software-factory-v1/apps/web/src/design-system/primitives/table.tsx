import { ChevronRight } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface DataTableColumn {
  readonly id: string
  readonly label: string
  /** A column of numbers is aligned to the right. */
  readonly numeric?: boolean | undefined
  /** A part of the table, such as `20%`. Tables under each other then have the same columns. */
  readonly width?: string | undefined
}

/** @riviere-role ui-design-system-primitive */
export interface DataTableRow {
  readonly key: string
  /** One cell for each column, by the id of the column. */
  readonly cells: Readonly<Record<string, ReactNode>>
  /** Opens the thing in the row. The whole row can be clicked then. */
  readonly onOpen?: (() => void) | undefined
}

/** @riviere-role ui-design-system-primitive */
export interface PlainTableProps {
  readonly columns: readonly DataTableColumn[]
  readonly rows: readonly DataTableRow[]
}

/** @riviere-role ui-design-system-primitive */
export interface DataTableProps extends PlainTableProps {
  readonly title: string
  /** What the title doesn't say, such as how much of the list is done. */
  readonly note?: ReactNode | undefined
}

function cellClasses(column: DataTableColumn, isFirst: boolean): string {
  if (column.numeric === true) {
    return 'text-right whitespace-nowrap tabular-nums'
  }
  if (!isFirst) {
    return ''
  }
  return column.width === undefined ? 'w-1/2 font-medium' : 'font-medium'
}

/**
 * The rows and the head of a table, for a panel that has its own title.
 * @riviere-role ui-design-system-primitive
 */
export function PlainTable({ columns, rows }: Readonly<PlainTableProps>): ReactElement {
  const opens = rows.some((row) => row.onOpen !== undefined)
  const layout = columns.some((column) => column.width !== undefined) ? 'table-fixed' : ''
  return (
    <div className="overflow-x-auto">
      <table
        className={`w-full min-w-[720px] border-collapse text-left text-body text-[var(--cad-ink)] ${layout}`}
      >
        <thead>
          <tr className="border-y border-[var(--cad-line)] bg-[var(--cad-paper)]">
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                style={{ width: column.width }}
                className={`px-5 py-2 text-small font-medium text-[var(--cad-ink-2)] ${column.numeric === true ? 'text-right' : ''}`}
              >
                {column.label}
              </th>
            ))}
            {opens ? (
              <th scope="col" className="w-10">
                <span className="sr-only">Open</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              className={`relative border-b border-[var(--cad-line-soft)] last:border-b-0 ${row.onOpen === undefined ? '' : 'hover:bg-[var(--cad-paper)]'}`}
            >
              {columns.map((column, index) => (
                <td
                  key={column.id}
                  className={`px-5 py-3 align-middle ${cellClasses(column, index === 0)}`}
                >
                  {index === 0 && row.onOpen !== undefined ? (
                    <button
                      type="button"
                      onClick={row.onOpen}
                      className="cursor-pointer text-left font-medium after:absolute after:inset-0 after:content-['']"
                    >
                      {row.cells[column.id]}
                    </button>
                  ) : (
                    row.cells[column.id]
                  )}
                </td>
              ))}
              {opens ? (
                <td className="pr-4 text-[var(--cad-ink-3)]">
                  {row.onOpen === undefined ? null : <ChevronRight size={16} aria-hidden="true" />}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** @riviere-role ui-design-system-primitive */
export function DataTable({ title, note, columns, rows }: Readonly<DataTableProps>): ReactElement {
  return (
    <section aria-label={title} className="cad-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <h2 className="font-head text-heading font-bold text-[var(--cad-ink)]">{title}</h2>
        {note === undefined ? null : (
          <div className="text-body text-[var(--cad-ink-2)]">{note}</div>
        )}
      </div>
      <PlainTable columns={columns} rows={rows} />
    </section>
  )
}
