import { describe, expect, it } from 'vitest'
import {
  AGENT_NOTIFIED,
  AGENT_WROTE,
  COMMENT_RAISED,
  openThread,
  pendingWith,
  PERSON_WROTE,
  resolvedThread,
  SECOND_PERSON_WROTE,
  STAGE,
  workspaceOf,
} from './__fixtures__/pending-comment-work'
import { commentThreadOf, EPIC_SLUG } from './agent-connect-fixtures'
import { commentWorkPromptOf, pendingCommentWorkOf, type CommentWorkPending } from './comment-work'

function promptOf(pending: CommentWorkPending): string {
  return commentWorkPromptOf(pending, {
    sharedRules: '# Rules for every stage\n',
    commentRules: '# Replying to comments\n',
  })
}

describe('pendingCommentWorkOf', () => {
  it('returns the open thread of an epic with the comment-raised request', () => {
    expect(
      pendingCommentWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: workspaceOf({
          agentRequests: [COMMENT_RAISED],
          threads: [openThread('th-wrong')],
        }),
      }),
    ).toStrictEqual({
      working: {
        epicSlug: EPIC_SLUG,
        title: 'Agent Connect Check',
        summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
        stage: STAGE,
      },
      threads: [openThread('th-wrong')],
      requests: [COMMENT_RAISED],
      documents: workspaceOf({ agentRequests: [], threads: [] }).documents,
      changedDocuments: [],
      readUntil: PERSON_WROTE.createdAt,
    })
  })

  it('returns the agent-notified request of an epic with an open thread', () => {
    expect(pendingWith([openThread('th-wrong')], [AGENT_NOTIFIED]).requests).toStrictEqual([
      AGENT_NOTIFIED,
    ])
  })

  it('returns the changed document of an epic without a comment', () => {
    expect(
      pendingWith([], [AGENT_NOTIFIED]).changedDocuments.map(({ docType }) => docType),
    ).toStrictEqual(['problem-definition'])
  })

  it('returns every request the person raised in the order the epic lists them', () => {
    expect(
      pendingWith([openThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED]).requests,
    ).toStrictEqual([COMMENT_RAISED, AGENT_NOTIFIED])
  })

  it.each([
    { state: 'no request', agentRequests: [], threads: [openThread('th-wrong')] },
    {
      state: 'only resolved threads',
      agentRequests: [COMMENT_RAISED],
      threads: [resolvedThread('th-wrong')],
    },
    {
      state: 'only the requests stage-moved, answers-sent',
      agentRequests: [
        { job: 'stage-moved', stage: STAGE },
        { job: 'answers-sent', stage: STAGE },
      ],
      threads: [openThread('th-wrong')],
    },
  ] as const)('returns undefined for an epic with $state', ({ agentRequests, threads }) => {
    expect(
      pendingCommentWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: workspaceOf({ agentRequests, threads }),
      }),
    ).toBeUndefined()
  })
})

describe('commentWorkPromptOf', () => {
  it('returns the whole prompt for one open thread of three messages', () => {
    expect(
      promptOf(
        pendingWith([
          commentThreadOf({
            id: 'th-wrong',
            messages: [PERSON_WROTE, AGENT_WROTE, SECOND_PERSON_WROTE],
          }),
        ]),
      ),
    ).toBe(
      [
        'You are the planning agent for one epic, and the epic has reached problem-definition.',
        '',
        'The epic, as the person wrote it:',
        'Title: Agent Connect Check',
        'Summary: Prove the bridge carries one stage of one epic to the agent and back.',
        '',
        'The person has written to you about it. These are the comments on it that are still open, in the order they were written. Each quotes the passage it was written on, then every message in the thread, oldest first, with who wrote it.',
        '',
        '### th-wrong, on the problem-definition document, quoted under "The problem"',
        '> Maintainers wait for a stage, and the agent writes it.',
        '- human (2026-12-05T09:10:00.000Z): It is the agent that waits, not the maintainer.',
        '- agent (2026-12-05T09:12:00.000Z): Then the sentence names the agent.',
        '- human (2026-12-05T09:14:00.000Z): It still reads wrong.',
        'The person wrote last in this thread, so it waits on your reply.',
        '',
        'These are the documents, as they are now.',
        '',
        '<document type="problem-definition" status="draft">',
        '# Problem\n\nMaintainers wait for a stage, and the agent writes it.',
        '</document>',
        '',
        'The rules for every stage:',
        '',
        '<rules>',
        '# Rules for every stage',
        '</rules>',
        '',
        'The rules for a reply:',
        '',
        '<rules>',
        '# Replying to comments',
        '</rules>',
        '',
        'Answer with JSON only, in the shape {"readUntil":"2026-12-05T09:14:00.000Z","reviewed":[],"replies":[{"threadId":"<the id of a thread above>","body":"<what you answer>","edits":[{"replace":"<the exact words of the document>","with":"<the new words>"}]}]}.',
        'Copy "readUntil" and "reviewed" exactly. They tell the factory what you have read.',
        'Reply to each thread above that waits on you, and to no thread that is not named above.',
        'Change a document with "edits", and leave "edits" out of a reply that changes nothing.',
        'Each edit changes the document its thread is on. Copy the words after "replace" exactly, with their line breaks. They have to be in the document once. An approved document can’t be changed.',
      ].join('\n'),
    )
  })

  it('asks the agent to read a changed document again and to comment on it', () => {
    const prompt = promptOf(pendingWith([], [AGENT_NOTIFIED]))

    expect(prompt).toContain(
      'The person has changed the problem-definition document and wants you to read it again.',
    )
    expect(prompt).toContain('<document type="problem-definition" status="draft">')
    expect(prompt).toContain(
      '"reviewed":["problem-definition"],"replies":[],"comments":[{"passage":"<the exact words of the changed document>","body":"<what has to be corrected or decided>"}]}.',
    )
    expect(prompt).not.toContain('The person has written to you')
  })

  it('leaves out a document without an open thread', () => {
    expect(promptOf(pendingWith([openThread('th-wrong')]))).not.toContain(
      'type="solution-exploration"',
    )
  })

  it('leaves out a resolved thread', () => {
    const pending = pendingWith([openThread('th-wrong'), resolvedThread('th-settled')])

    expect(promptOf(pending)).not.toContain('th-settled')
  })

  it('quotes every line of a passage that has two lines', () => {
    const pending = pendingWith([
      commentThreadOf({
        id: 'th-two-lines',
        quote: 'Maintainers wait.\nNothing says what to write next.',
        messages: [PERSON_WROTE],
      }),
    ])

    expect(promptOf(pending)).toContain('> Maintainers wait.\n> Nothing says what to write next.')
  })

  it('says that the document changed when the quoted passage is no longer in it', () => {
    const pending = pendingWith([
      commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE], anchorState: 'detached' }),
    ])

    expect(promptOf(pending)).toContain(
      'The document has changed since this passage was quoted, so those words are no longer in it.',
    )
  })

  it('does not ask for a reply in a thread where the agent wrote last', () => {
    const pending = pendingWith([
      commentThreadOf({ id: 'th-quiet', messages: [PERSON_WROTE, AGENT_WROTE] }),
    ])

    expect(promptOf(pending)).not.toContain('waits on your reply')
  })
})
