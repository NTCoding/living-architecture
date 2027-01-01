import { describe, it, expect } from 'vitest'
import { formatList } from './format-list'

interface Widget {
  readonly type: string
  readonly name: string
}

const widgetLayout = {
  noun: { singular: 'widget', plural: 'widgets' },
  whenEmpty: 'No widgets found.',
  columns: [
    { kind: 'text' as const, textOf: (widget: Widget) => widget.type },
    { kind: 'text' as const, textOf: (widget: Widget) => widget.name },
  ],
}

describe('formatList', () => {
  it('returns the empty message when there are no items', () => {
    const result = formatList<Widget>([], widgetLayout)

    expect(result).toStrictEqual({ text: 'No widgets found.' })
  })

  it('uses the singular noun when there is one item', () => {
    const result = formatList([{ type: 'UI', name: 'Checkout' }], widgetLayout)

    expect(result).toStrictEqual({ text: '1 widget\n\nUI  Checkout' })
  })

  it('uses the plural noun and aligns columns when there are multiple items', () => {
    const result = formatList(
      [
        { type: 'UI', name: 'Checkout' },
        { type: 'API', name: 'POST /orders' },
      ],
      widgetLayout,
    )

    expect(result).toStrictEqual({
      text: ['2 widgets', '', 'UI   Checkout', 'API  POST /orders'].join('\n'),
    })
  })

  it('trims trailing whitespace from a row whose last cell is empty', () => {
    const result = formatList([{ type: 'UI', name: '' }], widgetLayout)

    expect(result).toStrictEqual({ text: '1 widget\n\nUI' })
  })
})
