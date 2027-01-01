import type { TextOutput } from './text-output'

interface CountedNoun {
  readonly singular: string
  readonly plural: string
}

type ListColumn<Item> =
  | { readonly kind: 'text'; readonly textOf: (item: Item) => string }
  | {
      readonly kind: 'count'
      readonly countOf: (item: Item) => number
      readonly noun: CountedNoun
    }

interface ListLayout<Item> {
  readonly noun: CountedNoun
  readonly whenEmpty: string
  readonly columns: readonly ListColumn<Item>[]
}

/** @riviere-role cli-response-formatter */
export function formatList<Item>(items: readonly Item[], layout: ListLayout<Item>): TextOutput {
  if (items.length === 0) return { text: layout.whenEmpty }
  const cells = layout.columns.map((column) => alignColumn(column, items))
  const rows = items.map((item) =>
    cells
      .map((cellOf) => cellOf(item))
      .join('  ')
      .trimEnd(),
  )
  return { text: [countWithNoun(items.length, layout.noun), '', ...rows].join('\n') }
}

function alignColumn<Item>(
  column: ListColumn<Item>,
  items: readonly Item[],
): (item: Item) => string {
  const textOf = column.kind === 'text' ? column.textOf : alignCounts(column, items)
  const width = widestOf(items.map(textOf))
  return (item) => textOf(item).padEnd(width)
}

function alignCounts<Item>(
  column: Extract<ListColumn<Item>, { readonly kind: 'count' }>,
  items: readonly Item[],
): (item: Item) => string {
  const width = widestOf(items.map((item) => String(column.countOf(item))))
  return (item) => countWithNoun(column.countOf(item), column.noun, width)
}

function countWithNoun(count: number, noun: CountedNoun, width = 0): string {
  return `${String(count).padStart(width)} ${count === 1 ? noun.singular : noun.plural}`
}

function widestOf(texts: readonly string[]): number {
  return texts.reduce((widest, text) => Math.max(widest, text.length), 0)
}
