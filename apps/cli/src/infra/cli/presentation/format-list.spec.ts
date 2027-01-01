import type { TextOutput } from './text-output'
import { formatList } from './format-list'

interface FruitStock {
  readonly name: string
  readonly count: number
}

const fruitStockLayout = {
  noun: { singular: 'fruit', plural: 'fruits' },
  whenEmpty: 'No fruits found.',
  columns: [
    { kind: 'text' as const, textOf: (fruit: FruitStock) => fruit.name },
    {
      kind: 'count' as const,
      countOf: (fruit: FruitStock) => fruit.count,
      noun: { singular: 'box', plural: 'boxes' },
    },
  ],
} as const

const textOnlyLayout = {
  noun: { singular: 'fruit', plural: 'fruits' },
  whenEmpty: 'No fruits found.',
  columns: [{ kind: 'text' as const, textOf: (fruit: FruitStock) => fruit.name }],
} as const

describe('formatList', () => {
  it('returns the empty message when there are no items', () => {
    expect(formatList<FruitStock>([], fruitStockLayout)).toStrictEqual({
      text: 'No fruits found.',
    } satisfies TextOutput)
  })

  it('prints a singular total line for one item', () => {
    expect(formatList([{ name: 'apple', count: 1 }], textOnlyLayout)).toStrictEqual({
      text: '1 fruit\n\napple',
    } satisfies TextOutput)
  })

  it('prints a plural total line for several items', () => {
    expect(
      formatList(
        [
          { name: 'apple', count: 1 },
          { name: 'mango', count: 1 },
        ],
        textOnlyLayout,
      ),
    ).toStrictEqual({
      text: '2 fruits\n\napple\nmango',
    } satisfies TextOutput)
  })

  it('pads the text column to the widest value', () => {
    expect(
      formatList(
        [
          { name: 'apple', count: 10 },
          { name: 'fig', count: 12 },
        ],
        fruitStockLayout,
      ),
    ).toStrictEqual({
      text: '2 fruits\n\napple  10 boxes\nfig    12 boxes',
    } satisfies TextOutput)
  })

  it('right-aligns counts within the count column', () => {
    expect(
      formatList(
        [
          { name: 'apple', count: 12 },
          { name: 'mango', count: 1 },
        ],
        fruitStockLayout,
      ),
    ).toStrictEqual({
      text: '2 fruits\n\napple  12 boxes\nmango   1 box',
    } satisfies TextOutput)
  })

  it('removes trailing spaces from a text-only row', () => {
    expect(
      formatList(
        [
          { name: 'apple', count: 1 },
          { name: 'fig', count: 1 },
        ],
        textOnlyLayout,
      ),
    ).toStrictEqual({
      text: '2 fruits\n\napple\nfig',
    } satisfies TextOutput)
  })
})
