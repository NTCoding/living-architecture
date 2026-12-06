import { describe, expect, it } from 'vitest'
import {
  PLANNING_AUTHOR_ROLES,
  THREAD_ANCHOR_STATES,
  THREAD_STATUSES,
  parseCommentThreadSnapshot,
  parseTextPassageAnchor,
} from '../index'

describe('CommentThreadSnapshot', () => {
  it('exposes the two thread anchor states', () => {
    expect(THREAD_ANCHOR_STATES).toStrictEqual(['attached', 'detached'])
  })

  it('exposes open plus resolved thread statuses', () => {
    expect(THREAD_STATUSES).toStrictEqual(['open', 'resolved'])
  })

  it('exposes human alongside agent planning author roles', () => {
    expect(PLANNING_AUTHOR_ROLES).toStrictEqual(['human', 'agent'])
  })

  it('parses a valid TextPassageAnchor', () => {
    const valid = parseTextPassageAnchor({
      quote: 'refractive frosted glass',
      prefix: 'paired with ',
      suffix: ' panels',
      headingPath: '2. Product Decision',
    })

    expect(valid.success).toBe(true)
  })

  it('rejects a TextPassageAnchor with an empty quote', () => {
    const invalid = parseTextPassageAnchor({
      quote: '',
      prefix: '',
      suffix: '',
      headingPath: '2. Product Decision',
    })

    expect(invalid.success).toBe(false)
  })

  it('parses a valid CommentThreadSnapshot payload', () => {
    const thread = parseCommentThreadSnapshot({
      id: 't-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'refractive frosted glass',
        prefix: 'paired with ',
        suffix: ' panels',
        headingPath: '2. Product Decision',
      },
      anchorState: 'attached',
      status: 'open',
      messages: [
        {
          id: 'm-01',
          author: 'human',
          body: 'Confirmed direction.',
          createdAt: '2026-11-28T10:00:00.000Z',
        },
      ],
      createdAt: '2026-11-28T10:00:00.000Z',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })

    expect(thread.success).toBe(true)
  })

  it('rejects a CommentThreadSnapshot without an anchor', () => {
    const invalid = parseCommentThreadSnapshot({ id: 't-01', epicSlug: 'software-factory-ux' })

    expect(invalid.success).toBe(false)
  })
})
