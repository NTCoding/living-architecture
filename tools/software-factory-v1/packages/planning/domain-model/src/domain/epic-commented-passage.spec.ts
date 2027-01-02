import { describe, expect, it } from 'vitest'
import { CommentThreadResolvedError, Epic, PassageNotReplaceableError } from '../index'

const NOW = '2026-11-30T09:10:00.000Z'
const DRAFT = '# Queue\n\nThe queue shows forty questions.\n'

function epicWithComment(input: {
  readonly markdown: string
  readonly status: 'draft' | 'approved'
}): Epic {
  const epic = Epic.createNew({
    slug: 'waiting-on-me-queue',
    code: 'EP-18',
    title: 'Waiting On Me Queue',
    summary: 'A queue with the one epic that waits on the maintainer.',
    nowIso: NOW,
  })
  epic.writeDocument({
    docType: 'problem-definition',
    markdown: input.markdown,
    expectedRevision: revisionOf(epic),
    status: input.status,
    nowIso: NOW,
  })
  epic.addCommentThread({
    threadId: 'T-01',
    docType: 'problem-definition',
    anchor: { quote: 'forty questions', prefix: '', suffix: '', headingPath: 'Queue' },
    body: 'It is four.',
    author: 'human',
    nowIso: NOW,
  })
  return epic
}

function problemDefinitionOf(epic: Epic) {
  return epic
    .toDocumentSnapshots()
    .filter((document) => document.docType === 'problem-definition')
    .map(({ markdown, revision }) => ({ markdown, revision }))
}

function revisionOf(epic: Epic): string {
  return problemDefinitionOf(epic)
    .map((document) => document.revision)
    .join('')
}

function changeForty(epic: Epic) {
  return epic.changeCommentedPassage({
    threadId: 'T-01',
    passage: 'forty',
    replacement: 'four',
    nowIso: NOW,
  })
}

describe('Epic.changeCommentedPassage', () => {
  it('replaces the passage in the document the comment is on', () => {
    const epic = epicWithComment({ markdown: DRAFT, status: 'draft' })

    changeForty(epic)

    expect(problemDefinitionOf(epic)[0]?.markdown).toContain('The queue shows four questions.')
  })

  it('records an applied agent edit for the comment', () => {
    const notice = changeForty(epicWithComment({ markdown: DRAFT, status: 'draft' }))

    expect(notice).toMatchObject({
      docType: 'problem-definition',
      kind: 'applied',
      threadId: 'T-01',
      summary: 'The agent changed this document for comment T-01.',
    })
  })

  it.each([
    {
      why: 'the passage is not in the document',
      markdown: '# Queue\n\nThe queue shows questions.\n',
      status: 'draft',
      reason: '"forty" is in it 0 times, and it has to be there once.',
    },
    {
      why: 'the passage is in the document twice',
      markdown: '# Queue\n\nThe queue shows forty of forty questions.\n',
      status: 'draft',
      reason: '"forty" is in it 2 times, and it has to be there once.',
    },
    {
      why: 'the document is approved',
      markdown: DRAFT,
      status: 'approved',
      reason: 'it is approved, and only a draft can be changed.',
    },
  ] as const)('throws PassageNotReplaceableError when $why', ({ markdown, status, reason }) => {
    const epic = epicWithComment({ markdown, status })

    expect(() => changeForty(epic)).toThrow(
      new PassageNotReplaceableError('problem-definition', reason),
    )
  })

  it('throws CommentThreadResolvedError when the comment is resolved', () => {
    const epic = epicWithComment({ markdown: DRAFT, status: 'draft' })
    epic.resolveCommentThread({ threadId: 'T-01', nowIso: NOW })

    expect(() => changeForty(epic)).toThrow(CommentThreadResolvedError)
  })

  it('throws PassageNotReplaceableError for an empty passage', () => {
    const epic = epicWithComment({ markdown: DRAFT, status: 'draft' })

    expect(() =>
      epic.changeCommentedPassage({
        threadId: 'T-01',
        passage: '',
        replacement: 'four',
        nowIso: NOW,
      }),
    ).toThrow(PassageNotReplaceableError)
  })
})
