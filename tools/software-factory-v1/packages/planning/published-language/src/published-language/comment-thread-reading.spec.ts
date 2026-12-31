import type { CommentThreadSnapshot } from '../index'
import { CommentThreadReading, InvalidCommentThreadReadMarkError } from '../index'
import { describe, expect, it } from 'vitest'

const ANCHOR = {
  quote: 'refractive frosted glass panels',
  prefix: 'paired with ',
  suffix: '.',
  headingPath: 'PRD: Software Factory UX',
} as const

function thread(overrides: Partial<CommentThreadSnapshot>): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    anchor: ANCHOR,
    anchorState: 'attached',
    status: 'open',
    messages: [
      {
        id: 'M-01',
        author: 'human',
        body: 'Say it plainer.',
        createdAt: '2026-11-20T09:00:00.000Z',
      },
      {
        id: 'M-02',
        author: 'agent',
        body: 'Plainer wording below.',
        createdAt: '2026-11-20T09:30:00.000Z',
      },
      {
        id: 'M-03',
        author: 'human',
        body: 'Keep the second line.',
        createdAt: '2026-11-20T10:00:00.000Z',
      },
    ],
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  }
}

describe('CommentThreadReading.unreadMessages', () => {
  it('returns the messages after the read mark', () => {
    const reading = CommentThreadReading.fromSnapshot(thread({ lastReadMessageId: 'M-01' }))

    expect(reading.unreadMessages().map((message) => message.id)).toStrictEqual(['M-02', 'M-03'])
  })

  it('returns no message when the read mark is at the newest message', () => {
    const reading = CommentThreadReading.fromSnapshot(thread({ lastReadMessageId: 'M-03' }))

    expect(reading.unreadMessages()).toStrictEqual([])
  })

  it('returns no message for a thread that has no read mark', () => {
    const reading = CommentThreadReading.fromSnapshot(thread({}))

    expect(reading.unreadMessages()).toStrictEqual([])
  })

  it('throws InvalidCommentThreadReadMarkError when the read mark is not a message of the thread', () => {
    const reading = CommentThreadReading.fromSnapshot(thread({ lastReadMessageId: 'M-99' }))

    expect(() => reading.unreadMessages()).toThrow(InvalidCommentThreadReadMarkError)
    expect(() => reading.unreadMessages()).toThrow(
      "Expected read mark 'M-99' to be a message of thread 'T-01', got no such message.",
    )
  })
})
