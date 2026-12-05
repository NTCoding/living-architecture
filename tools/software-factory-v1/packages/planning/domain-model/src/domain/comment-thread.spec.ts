import { describe, expect, it } from 'vitest'
import { CommentThread } from '../index'

const ANCHOR = {
  quote: 'collaborative review',
  prefix: 'Enable ',
  suffix: ' inside workspace.',
  headingPath: '## Product Decision',
} as const

describe('CommentThread', () => {
  it('returns the same detached instance when markdown remains unmatched', () => {
    const thread = CommentThread.fromNewThread({
      id: 'T-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: ANCHOR,
      messageId: 'm-1',
      author: 'human',
      body: 'Clarify',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const detached = thread.reconcileWithMarkdown('unrelated text', '2026-11-28T10:01:00.000Z')
    const unchangedDetached = detached.reconcileWithMarkdown(
      'still unrelated',
      '2026-11-28T10:02:00.000Z',
    )

    expect(unchangedDetached).toBe(detached)
  })
})
