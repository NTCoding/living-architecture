import type { AnswerCommentRoundInput } from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import {
  AGENT_NOTIFIED,
  COMMENT_RAISED,
  openThread,
  pendingWith,
  PERSON_WROTE,
  SECOND_PERSON_WROTE,
} from './__fixtures__/pending-comment-work'
import { AgentAnswerIsOutdated } from './agent-answer'
import { commentThreadOf, EPIC_SLUG } from './agent-connect-fixtures'
import {
  CommentMessageTooLong,
  CommentPassageNotFound,
  CommentRepliesAreEmpty,
  CommentThreadNotInPrompt,
  UnreadableCommentReplies,
  writeCommentReplies,
  type CommentRoundCommands,
} from './comment-replies'
import type { CommentWorkPending } from './comment-work'

const NOW_ISO = '2026-12-05T09:30:00.000Z'

/** What the agent copies from the prompt. */
const AS_IN_THE_PROMPT = { readUntil: PERSON_WROTE.createdAt, reviewed: [] }

const REPLY_TO_ANOTHER_THREAD = {
  ...AS_IN_THE_PROMPT,
  replies: [{ threadId: 'th-elsewhere', body: 'About something else.' }],
}

class NothingWasRefused extends Error {
  constructor() {
    super('The answer was to be refused, and it was taken instead.')
    this.name = 'NothingWasRefused'
  }
}

interface RecordingCommands {
  readonly commands: CommentRoundCommands
  readonly rounds: readonly AnswerCommentRoundInput[]
}

function recordingCommands(): RecordingCommands {
  const rounds: AnswerCommentRoundInput[] = []
  return {
    commands: {
      nowIso: NOW_ISO,
      answerCommentRound: {
        execute: async (input) => {
          rounds.push(input)
          return { threads: [] }
        },
      },
    },
    rounds,
  }
}

interface Refusal {
  readonly error: Error
  readonly rounds: readonly AnswerCommentRoundInput[]
}

async function refusalOf(answer: unknown, pending: CommentWorkPending): Promise<Refusal> {
  const { commands, rounds } = recordingCommands()
  try {
    await writeCommentReplies({ pending, commands, answer })
  } catch (error) {
    if (error instanceof Error) {
      return { error, rounds }
    }
  }
  throw new NothingWasRefused()
}

describe('writeCommentReplies', () => {
  it('writes every reply of the answer to its thread', async () => {
    const { commands, rounds } = recordingCommands()

    await writeCommentReplies({
      pending: pendingWith([openThread('th-wrong'), openThread('th-again')]),
      commands,
      answer: {
        ...AS_IN_THE_PROMPT,
        replies: [
          { threadId: 'th-wrong', body: 'The sentence names the agent.' },
          { threadId: 'th-again', body: 'Rewritten, and the wait is now the agent’s.' },
        ],
      },
    })

    expect(rounds.map((round) => round.replies)).toStrictEqual([
      [
        { threadId: 'th-wrong', body: 'The sentence names the agent.', edits: [] },
        { threadId: 'th-again', body: 'Rewritten, and the wait is now the agent’s.', edits: [] },
      ],
    ])
  })

  it('writes the changes a reply makes in the document', async () => {
    const { commands, rounds } = recordingCommands()

    await writeCommentReplies({
      pending: pendingWith([openThread('th-wrong')]),
      commands,
      answer: {
        ...AS_IN_THE_PROMPT,
        replies: [
          {
            threadId: 'th-wrong',
            body: 'Changed.',
            edits: [{ replace: 'Maintainers wait', with: 'The agent waits' }],
          },
        ],
      },
    })

    expect(rounds.flatMap((round) => round.replies).map((reply) => reply.edits)).toStrictEqual([
      [{ passage: 'Maintainers wait', replacement: 'The agent waits' }],
    ])
  })

  it('completes every request of the person in the same save as the replies', async () => {
    const { commands, rounds } = recordingCommands()
    const pending = pendingWith([openThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED])

    await writeCommentReplies({
      pending,
      commands,
      answer: {
        ...AS_IN_THE_PROMPT,
        reviewed: ['problem-definition'],
        replies: [{ threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.' }],
      },
    })

    expect(rounds).toStrictEqual([
      {
        epicSlug: EPIC_SLUG,
        checkedAgainst: { documents: pending.documents, threads: pending.threads },
        replies: [{ threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.', edits: [] }],
        comments: [],
        servedRequests: [COMMENT_RAISED, AGENT_NOTIFIED],
        nowIso: NOW_ISO,
      },
    ])
  })

  it('throws CommentThreadNotInPrompt for a reply to a thread the prompt never showed', async () => {
    const { error } = await refusalOf(
      REPLY_TO_ANOTHER_THREAD,
      pendingWith([openThread('th-wrong')]),
    )

    expect(error).toStrictEqual(new CommentThreadNotInPrompt('th-elsewhere'))
  })

  it('writes a reply of 400 characters', async () => {
    const { commands, rounds } = recordingCommands()
    const body = 'a'.repeat(400)

    await writeCommentReplies({
      pending: pendingWith([openThread('th-wrong')]),
      commands,
      answer: { ...AS_IN_THE_PROMPT, replies: [{ threadId: 'th-wrong', body }] },
    })

    expect(rounds.flatMap((round) => round.replies).map((reply) => reply.body)).toStrictEqual([
      body,
    ])
  })

  it('throws CommentMessageTooLong for a reply of 401 characters', async () => {
    const body = 'a'.repeat(401)
    const { error, rounds } = await refusalOf(
      { ...AS_IN_THE_PROMPT, replies: [{ threadId: 'th-wrong', body }] },
      pendingWith([openThread('th-wrong')]),
    )

    expect(error).toStrictEqual(new CommentMessageTooLong('The reply to th-wrong', body))
    expect(error.message).toBe('The reply to th-wrong has 401 characters. Write at most 400.')
    expect(rounds).toStrictEqual([])
  })

  it('completes no request when it refuses a reply', async () => {
    const { rounds } = await refusalOf(
      REPLY_TO_ANOTHER_THREAD,
      pendingWith([openThread('th-wrong')]),
    )

    expect(rounds).toStrictEqual([])
  })

  it('throws CommentRepliesAreEmpty for an answer that has no replies', async () => {
    const { error } = await refusalOf(
      { ...AS_IN_THE_PROMPT, replies: [] },
      pendingWith([openThread('th-wrong')]),
    )

    expect(error).toStrictEqual(new CommentRepliesAreEmpty())
  })

  it('completes no request for an answer that has no replies', async () => {
    const { rounds } = await refusalOf(
      { ...AS_IN_THE_PROMPT, replies: [] },
      pendingWith([openThread('th-wrong')]),
    )

    expect(rounds).toStrictEqual([])
  })

  it.each([
    {
      answer: { draft: '# Not a reply' },
      problem: 'the answer carries no list of replies.',
    },
    { answer: 'a reply', problem: 'the answer is not a JSON object.' },
    { answer: { reviewed: [], replies: ['th-wrong'] }, problem: 'reply 1 is not a JSON object.' },
    {
      answer: {
        reviewed: [],
        replies: [{ threadId: 'th-wrong', body: 'Changed.', edits: 'all of it' }],
      },
      problem: 'the edits of reply 1 are not a list.',
    },
    ...[{ with: 'new words' }, { replace: '', with: 'new words' }, { replace: 'old words' }].map(
      (edit) => ({
        answer: {
          reviewed: [],
          replies: [{ threadId: 'th-wrong', body: 'Changed.', edits: [edit] }],
        },
        problem:
          'an edit of reply 1 has to have "replace" with the words it changes, and "with" with the new words.',
      }),
    ),
    {
      answer: { reviewed: [], replies: [{ body: 'Named.' }] },
      problem: 'reply 1 names no thread.',
    },
    { answer: { replies: [], comments: 'none' }, problem: '"comments" is not a list.' },
    { answer: { replies: [] }, problem: '"reviewed" is missing. Copy it from the prompt.' },
    ...['It says so.', { passage: '', body: 'Two owners.' }, { passage: 'Maintainers' }].map(
      (comment) => ({
        answer: { reviewed: [], replies: [], comments: [comment] },
        problem:
          'comment 1 has to have "passage" with words of the document, and "body" with what you found.',
      }),
    ),
    {
      answer: { reviewed: [], replies: [{ threadId: 'th-wrong', body: '' }] },
      problem: 'reply 1 says nothing.',
    },
  ])('throws UnreadableCommentReplies that says $problem', async ({ answer, problem }) => {
    const { error } = await refusalOf(answer, pendingWith([openThread('th-wrong')]))

    expect(error).toStrictEqual(new UnreadableCommentReplies([problem]))
    expect(error.message).toBe(`The replies to the comments could not be read: ${problem}`)
  })
})

const READ_BEFORE_THE_NEW_MESSAGE = PERSON_WROTE.createdAt
const REPLY = { threadId: 'th-wrong', body: 'The sentence names the agent.' }

/** The round as it is once the agent hands in its answer. */
async function roundOf(
  pending: CommentWorkPending,
  answer: Record<string, unknown>,
): Promise<AnswerCommentRoundInput | undefined> {
  const { commands, rounds } = recordingCommands()
  await writeCommentReplies({
    pending,
    commands,
    answer: {
      readUntil: pending.readUntil,
      reviewed: ['problem-definition'],
      replies: [],
      ...answer,
    },
  })
  return rounds[0]
}

describe('writeCommentReplies when the person did something while the agent was writing', () => {
  const newThread = commentThreadOf({ id: 'th-new', messages: [SECOND_PERSON_WROTE] })

  it('keeps the request for a new comment that has no reply', async () => {
    const pending = pendingWith([openThread('th-wrong'), newThread])

    expect(
      await roundOf(pending, { readUntil: READ_BEFORE_THE_NEW_MESSAGE, replies: [REPLY] }),
    ).toMatchObject({
      replies: [REPLY],
      servedRequests: [],
    })
  })

  it('accepts an answer without replies when the only comment is new', async () => {
    const pending = pendingWith([newThread], [COMMENT_RAISED, AGENT_NOTIFIED])

    expect(await roundOf(pending, { readUntil: READ_BEFORE_THE_NEW_MESSAGE })).toMatchObject({
      servedRequests: [AGENT_NOTIFIED],
    })
  })

  it('refuses a reply to a thread in which the person wrote again', async () => {
    const thread = commentThreadOf({
      id: 'th-wrong',
      messages: [PERSON_WROTE, SECOND_PERSON_WROTE],
    })
    const { error, rounds } = await refusalOf(
      { ...AS_IN_THE_PROMPT, replies: [REPLY] },
      pendingWith([thread]),
    )

    expect(error).toStrictEqual(
      new AgentAnswerIsOutdated('The person wrote again in th-wrong while you were writing.'),
    )
    expect(error.message).toBe(
      'The person wrote again in th-wrong while you were writing. Nothing was saved. This is the work as it is now. Read it, then correct your answer.',
    )
    expect(rounds).toStrictEqual([])
  })

  it.each([
    { readUntil: undefined },
    { readUntil: 'the time from the prompt' },
    { readUntil: SECOND_PERSON_WROTE.createdAt },
  ])('refuses an answer with $readUntil as the time of the prompt', async ({ readUntil }) => {
    const { error, rounds } = await refusalOf(
      { ...AS_IN_THE_PROMPT, readUntil, replies: [REPLY] },
      pendingWith([openThread('th-wrong')]),
    )

    expect(error).toStrictEqual(
      new UnreadableCommentReplies([
        '"readUntil" isn’t the one from the prompt. Copy it from there.',
      ]),
    )
    expect(rounds).toStrictEqual([])
  })

  it('keeps the request when "Notify agent" was pressed after the agent read the prompt', async () => {
    const pending = pendingWith([openThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED])

    expect(await roundOf(pending, { reviewed: [], replies: [REPLY] })).toMatchObject({
      servedRequests: [COMMENT_RAISED],
    })
  })

  it('keeps the request for a document that changed again', async () => {
    const pending = pendingWith([], [AGENT_NOTIFIED])

    expect(await roundOf(pending, { readUntil: '2026-12-05T08:59:00.000Z' })).toMatchObject({
      servedRequests: [],
    })
  })
})

describe('writeCommentReplies for a document that the person changed', () => {
  const pending = pendingWith([], [AGENT_NOTIFIED])

  it('finds the words of a comment when the document has them with Markdown marks', async () => {
    const marked = {
      ...pending,
      changedDocuments: pending.changedDocuments.map((document) => ({
        ...document,
        markdown: '# Problem\n\n## Who\n\nThe agent writes `requests.yml` and **every** reply.\n',
      })),
    }
    const passage = 'The agent writes requests.yml and every reply.'

    expect(
      (await roundOf(marked, { comments: [{ passage, body: 'Not the issues.' }] }))?.comments,
    ).toMatchObject([{ anchor: { quote: passage, headingPath: 'Who' } }])
  })

  it('completes the request when the agent has nothing to say about the change', async () => {
    expect(await roundOf(pending, {})).toMatchObject({
      replies: [],
      comments: [],
      servedRequests: [AGENT_NOTIFIED],
    })
  })

  it('writes a comment of the agent beside the words that it is about', async () => {
    const comments = [{ passage: 'the agent writes it', body: 'The summary says the opposite.' }]

    expect((await roundOf(pending, { comments }))?.comments).toStrictEqual([
      {
        docType: 'problem-definition',
        anchor: { quote: 'the agent writes it', prefix: '', suffix: '', headingPath: 'Problem' },
        body: 'The summary says the opposite.',
      },
    ])
  })

  it('uses the title of the document for words above its first heading', async () => {
    const comments = [{ passage: '# Problem', body: 'The title is too short.' }]

    expect((await roundOf(pending, { comments }))?.comments).toMatchObject([
      { anchor: { headingPath: 'problem-definition' } },
    ])
  })

  it('refuses a comment about words that the document does not have', async () => {
    const { error } = await refusalOf(
      {
        readUntil: pending.readUntil,
        reviewed: ['problem-definition'],
        replies: [],
        comments: [{ passage: 'nowhere', body: 'Two owners.' }],
      },
      pending,
    )

    expect(error).toStrictEqual(new CommentPassageNotFound('nowhere'))
  })
})
