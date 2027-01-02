import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { Schema } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { groupHighlightRanges, resolveInlineThreadRanges } from './resolve-inline-thread-ranges'

const TEST_SCHEMA = new Schema({
  nodes: {
    doc: { content: 'block+' },
    quote: { content: 'block+', group: 'block' },
    heading: {
      attrs: { level: { default: 2 } },
      content: 'inline*',
      group: 'block',
    },
    paragraph: { content: 'inline*', group: 'block' },
    text: { group: 'inline' },
  },
})

function makeThread(
  id: string,
  quote: string,
  {
    prefix = '',
    suffix = '',
    headingPath = '1. Overview',
  }: {
    readonly prefix?: string
    readonly suffix?: string
    readonly headingPath?: string
  } = {},
): CommentThreadSnapshot {
  return {
    id,
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    anchor: {
      quote,
      prefix,
      suffix,
      headingPath,
    },
    anchorState: 'attached',
    status: 'open',
    messages: [],
    createdAt: '2026-11-28T09:00:00.000Z',
    updatedAt: '2026-11-28T09:00:00.000Z',
  }
}

const PRODUCT_DECISION = TEST_SCHEMA.node('doc', null, [
  TEST_SCHEMA.node('heading', { level: 2 }, [TEST_SCHEMA.text('2. Product Decision')]),
  TEST_SCHEMA.node('paragraph', null, [
    TEST_SCHEMA.text(
      'The Living Architecture Software Factory adopts Living CAD: static precision drafting chrome.',
    ),
  ]),
])

function passageTexts(
  doc: typeof PRODUCT_DECISION,
  threads: readonly CommentThreadSnapshot[],
): readonly string[] {
  return resolveInlineThreadRanges(doc, threads).map((range) =>
    doc.textBetween(range.from, range.to),
  )
}

describe('resolveInlineThreadRanges', () => {
  it('finds the occurrence whose surrounding text matches the comment when the quote repeats', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('heading', { level: 2 }, [TEST_SCHEMA.text('1. Overview')]),
      TEST_SCHEMA.node('paragraph', null, [
        TEST_SCHEMA.text('First mentions target phrase in overview.'),
      ]),
      TEST_SCHEMA.node('heading', { level: 2 }, [TEST_SCHEMA.text('2. Constraints')]),
      TEST_SCHEMA.node('paragraph', null, [
        TEST_SCHEMA.text('Second mentions target phrase in constraints.'),
      ]),
    ])

    const ranges = resolveInlineThreadRanges(doc, [
      makeThread('T-01', 'target phrase', {
        prefix: 'Second mentions ',
        suffix: ' in constraints.',
        headingPath: '2. Constraints',
      }),
    ])

    expect(ranges).toHaveLength(1)
    expect(doc.textBetween(ranges[0]?.from ?? 0, ranges[0]?.to ?? 0)).toBe('target phrase')
    expect(ranges[0]?.from).toBeGreaterThan(50)
  })

  it('leaves out a comment whose passage overlaps the passage of an earlier comment', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('paragraph', null, [
        TEST_SCHEMA.text('paired with refractive frosted glass panels and flow topology.'),
      ]),
    ])

    const ranges = resolveInlineThreadRanges(doc, [
      makeThread('T-01', 'refractive frosted glass panels and flow topology'),
      makeThread('T-02', 'frosted glass panels'),
    ])

    expect(ranges.map((range) => range.threadId)).toStrictEqual(['T-01'])
  })

  it('gives two comments that quote the same repeated words an occurrence each', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Alpha repeated token here.')]),
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Beta repeated token there.')]),
    ])

    const ranges = resolveInlineThreadRanges(doc, [
      makeThread('T-01', 'repeated token'),
      makeThread('T-02', 'repeated token'),
    ])

    expect(ranges).toHaveLength(2)
    expect(ranges[0]?.from).not.toBe(ranges[1]?.from)
  })

  it('gives two comments that name one passage the same way the same single passage', () => {
    const ranges = resolveInlineThreadRanges(PRODUCT_DECISION, [
      makeThread('T-08', 'Living CAD', { prefix: 'adopts ', suffix: ': static' }),
      makeThread('T-23', 'Living CAD', { prefix: 'adopts ', suffix: ': static' }),
    ])

    expect(ranges).toHaveLength(2)
    expect(ranges[0]?.from).toBe(ranges[1]?.from)
    expect(ranges[0]?.to).toBe(ranges[1]?.to)
    expect(
      passageTexts(PRODUCT_DECISION, [
        makeThread('T-08', 'Living CAD', { prefix: 'adopts ', suffix: ': static' }),
      ]),
    ).toStrictEqual(['Living CAD'])
  })

  it('finds the occurrence its surrounding text describes even when another comment comes first', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Alpha token in the first line.')]),
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Beta token in the second line.')]),
    ])
    const threads = [
      makeThread('T-01', 'token', { suffix: ' in the second line.' }),
      makeThread('T-02', 'token', { suffix: ' in the first line.' }),
    ]

    const passages = resolveInlineThreadRanges(doc, threads).map((range) => ({
      id: range.threadId,
      opening: doc.textBetween(range.from, range.to + 20, ' '),
    }))

    expect(passages).toStrictEqual([
      { id: 'T-02', opening: 'token in the first line.' },
      { id: 'T-01', opening: 'token in the second line.' },
    ])
  })

  it('finds a passage that runs over several blocks, one of them empty', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Every epic stays where it is.')]),
      TEST_SCHEMA.node('paragraph', null, []),
      TEST_SCHEMA.node('heading', { level: 2 }, [TEST_SCHEMA.text('Why this shape')]),
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('The decision is written down.')]),
    ])
    const quote = doc.textBetween(7, 62, ' ')

    const ranges = resolveInlineThreadRanges(doc, [makeThread('T-01', quote)])

    expect(quote).toBe('epic stays where it is.  Why this shape The decision')
    expect(ranges).toStrictEqual([{ threadId: 'T-01', from: 7, to: 62 }])
  })

  it('leaves out a comment whose passage is gone from the document', () => {
    const ranges = resolveInlineThreadRanges(PRODUCT_DECISION, [
      makeThread('T-02', 'amber pulsing badge in the left rail'),
    ])

    expect(ranges).toStrictEqual([])
  })

  it('finds a passage inside a heading', () => {
    expect(
      passageTexts(PRODUCT_DECISION, [
        makeThread('T-13', 'Product Decision', { headingPath: '2. Product Decision' }),
      ]),
    ).toStrictEqual(['Product Decision'])
  })

  it('returns no range when the document has no comments', () => {
    expect(resolveInlineThreadRanges(PRODUCT_DECISION, [])).toStrictEqual([])
  })

  it('leaves out a comment that quotes nothing', () => {
    expect(resolveInlineThreadRanges(PRODUCT_DECISION, [makeThread('T-01', '')])).toStrictEqual([])
  })

  it('finds a passage nested inside another block', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('heading', { level: 2 }, [TEST_SCHEMA.text('1. Overview')]),
      TEST_SCHEMA.node('quote', null, [
        TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Quoted words for a comment.')]),
      ]),
    ])

    expect(passageTexts(doc, [makeThread('T-01', 'Quoted words')])).toStrictEqual(['Quoted words'])
  })

  it('finds a passage whose heading path names a section inside a section', () => {
    const doc = TEST_SCHEMA.node('doc', null, [
      TEST_SCHEMA.node('heading', { level: 2 }, [TEST_SCHEMA.text('1. Overview')]),
      TEST_SCHEMA.node('paragraph', null, [TEST_SCHEMA.text('Signal rules sit under overview.')]),
    ])

    expect(
      passageTexts(doc, [
        makeThread('T-02', 'Signal rules', { headingPath: '1. Overview > Signal Rules' }),
      ]),
    ).toStrictEqual(['Signal rules'])
  })
})

describe('groupHighlightRanges', () => {
  const THREADS_ON_ONE_PASSAGE: readonly CommentThreadSnapshot[] = [
    makeThread('T-23', 'Living CAD', { prefix: 'adopts ', suffix: ': static' }),
    {
      ...makeThread('T-09', 'Living CAD', { prefix: 'adopts ', suffix: ': static' }),
      status: 'resolved',
    },
    makeThread('T-08', 'Living CAD', { prefix: 'adopts ', suffix: ': static' }),
  ]

  it('returns one highlight for three comments on the same passage', () => {
    const highlights = groupHighlightRanges(
      resolveInlineThreadRanges(PRODUCT_DECISION, THREADS_ON_ONE_PASSAGE),
      THREADS_ON_ONE_PASSAGE,
    )

    expect(
      highlights.map((highlight) => PRODUCT_DECISION.textBetween(highlight.from, highlight.to)),
    ).toStrictEqual(['Living CAD'])
  })

  it('lists the open threads of a highlight before the resolved ones', () => {
    const highlights = groupHighlightRanges(
      resolveInlineThreadRanges(PRODUCT_DECISION, THREADS_ON_ONE_PASSAGE),
      THREADS_ON_ONE_PASSAGE,
    )

    expect(highlights.map((highlight) => highlight.threadIds)).toStrictEqual([
      ['T-08', 'T-23', 'T-09'],
    ])
  })

  it('returns no highlight when no comment has a passage', () => {
    expect(groupHighlightRanges([], [makeThread('T-02', 'amber pulsing badge')])).toStrictEqual([])
  })
})
