import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { formatThreadLines } from './comment-thread-output'

const THREAD_WITHOUT_MESSAGES: CommentThreadSnapshot = {
  id: 'thread-1',
  epicSlug: 'software-factory-ux',
  docType: 'prd',
  anchor: { quote: 'Scope', prefix: '', suffix: '', headingPath: 'Scope' },
  anchorState: 'attached',
  status: 'open',
  messages: [],
  createdAt: '2026-11-20T11:00:00.000Z',
  updatedAt: '2026-11-20T11:00:00.000Z',
}

describe('formatThreadLines', () => {
  it('returns “No comment threads found.” for an empty list', () => {
    expect(formatThreadLines([])).toBe('No comment threads found.')
  })

  it('shows “no messages” for a thread without messages', () => {
    expect(formatThreadLines([THREAD_WITHOUT_MESSAGES])).toContain('no messages')
  })
})
