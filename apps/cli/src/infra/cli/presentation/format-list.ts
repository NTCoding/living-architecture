import type { TextOutput } from './text-output'

const COLUMN_SEPARATOR = '  '

interface CountedNoun {
  readonly singular: string
  readonly plural: string
}

interface ListColumn<Item> {
  readonly textOf: (item: Item) => string
}

interface ListLayout<Item> {
  readonly noun: CountedNoun
  readonly whenEmpty: string
  readonly columns: readonly ListColumn<Item>[]
}

interface MeasuredColumn<Item> {
  readonly column: ListColumn<Item>
  readonly width: number
}

function cellText<Item>(column: ListColumn<Item>, item: Item): string {
  return column.textOf(item).replaceAll('\r', '\\r').replaceAll('\n', '\\n')
}

function measureColumn<Item>(
  column: ListColumn<Item>,
  items: readonly Item[],
): MeasuredColumn<Item> {
  return {
    column,
    width: items.reduce((widest, item) => Math.max(widest, cellText(column, item).length), 0),
  }
}

function formatRow<Item>(item: Item, measuredColumns: readonly MeasuredColumn<Item>[]): string {
  return measuredColumns
    .map(({ column, width }) => cellText(column, item).padEnd(width))
    .join(COLUMN_SEPARATOR)
    .trimEnd()
}

function countLabel(count: number, noun: CountedNoun): string {
  return `${count} ${count === 1 ? noun.singular : noun.plural}`
}

/** @riviere-role cli-output-formatter */
export function formatList<Item>(items: readonly Item[], layout: ListLayout<Item>): TextOutput {
  if (items.length === 0) {
    return { text: layout.whenEmpty }
  }
  const measuredColumns = layout.columns.map((column) => measureColumn(column, items))
  const rows = items.map((item) => formatRow(item, measuredColumns))
  return {
    text: [countLabel(items.length, layout.noun), '', ...rows].join('\n'),
  }
}
