import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { Schema } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { resolveInlineThreadRanges } from './resolve-inline-thread-ranges'

const TEST_SCHEMA = new Schema({
  nodes: {
    doc: { content: 'block+' },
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

describe('resolveInlineThreadRanges', () => {
  it('picks the occurrence matching prefix, suffix, and heading path when text repeats', () => {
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

  it('drops overlapping ranges rather than producing split highlights', () => {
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

  it('assigns separate occurrences to two threads quoting the same repeated string', () => {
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
})
