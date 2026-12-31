import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { formatEpicStatusLines, formatThreadLines } from './planning-output'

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

  it('says “no messages” about a thread that has none', () => {
    expect(formatThreadLines([THREAD_WITHOUT_MESSAGES])).toContain('no messages')
  })
})

describe('formatEpicStatusLines', () => {
  it('returns “No epics found.” for an empty list', () => {
    expect(formatEpicStatusLines([])).toBe('No epics found.')
  })
})
