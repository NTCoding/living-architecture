import { describe, expect, it } from 'vitest'
import { CommentThread } from '../index'

const ANCHOR = {
  quote: 'collaborative review',
  prefix: 'Enable ',
  suffix: ' inside workspace.',
  headingPath: '## Product Decision',
} as const

function threadOn(quote: string): CommentThread {
  return CommentThread.fromNewThread({
    id: 'T-01',
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    anchor: { ...ANCHOR, quote },
    messageId: 'm-1',
    author: 'human',
    body: 'Clarify',
    nowIso: '2026-11-28T10:00:00.000Z',
  })
}

describe('CommentThread', () => {
  it('returns the same detached thread when the document still lacks the words it quotes', () => {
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

  it.each([
    { text: 'bold', markdown: 'Reads **the queue** once.', quote: 'Reads the queue once' },
    { text: 'half-bold words', markdown: 'Reads the **qu**eue once.', quote: 'the queue once' },
    { text: 'code', markdown: 'Run `factory-plan` first.', quote: 'Run factory-plan first' },
    { text: 'a link', markdown: 'See [the plan](./PLAN.md) now.', quote: 'See the plan now' },
    { text: 'a line wrap', markdown: 'Reads\nthe queue.', quote: 'Reads the queue' },
    { text: 'two sections', markdown: 'One.\n\n## Why\n\nTwo.', quote: 'One. Why Two.' },
    { text: 'numbered steps', markdown: '1. Open\n2. Close', quote: 'Open Close' },
    { text: 'symbols alone', markdown: 'Plan → build', quote: '→' },
  ])('keeps a comment on $text when the document changes elsewhere', ({ markdown, quote }) => {
    const thread = threadOn(quote)

    const reconciled = thread.reconcileWithMarkdown(
      `${markdown}\n\nEdited elsewhere.`,
      '2026-11-28T10:01:00.000Z',
    )

    expect(reconciled.toSnapshot().anchorState).toBe('attached')
  })

  it.each([
    { text: 'words', markdown: 'Reads **the list** once.', quote: 'Reads the queue once' },
    { text: 'symbols', markdown: 'Plan and build', quote: '→' },
  ])('detaches a comment when the $text it quotes are gone', ({ markdown, quote }) => {
    const reconciled = threadOn(quote).reconcileWithMarkdown(markdown, '2026-11-28T10:01:00.000Z')

    expect(reconciled.toSnapshot().anchorState).toBe('detached')
  })
})
