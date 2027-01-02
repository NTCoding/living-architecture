import type { AnswerCommentRoundInput } from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import {
  AGENT_NOTIFIED,
  COMMENT_RAISED,
  openThread,
  pendingWith,
} from './__fixtures__/pending-comment-work'
import { EPIC_SLUG } from './agent-connect-fixtures'
import {
  CommentRepliesAreEmpty,
  CommentReplyTooLong,
  CommentThreadNotInPrompt,
  UnreadableCommentReplies,
  writeCommentReplies,
  type CommentRoundCommands,
  type CommentWorkPending,
} from './comment-work'

const NOW_ISO = '2026-12-05T09:30:00.000Z'

const REPLY_TO_ANOTHER_THREAD = {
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

    await writeCommentReplies({
      pending: pendingWith([openThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED]),
      commands,
      answer: { replies: [{ threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.' }] },
    })

    expect(rounds).toStrictEqual([
      {
        epicSlug: EPIC_SLUG,
        replies: [{ threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.', edits: [] }],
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
      answer: { replies: [{ threadId: 'th-wrong', body }] },
    })

    expect(rounds.flatMap((round) => round.replies).map((reply) => reply.body)).toStrictEqual([
      body,
    ])
  })

  it('throws CommentReplyTooLong for a reply of 401 characters', async () => {
    const body = 'a'.repeat(401)
    const { error, rounds } = await refusalOf(
      { replies: [{ threadId: 'th-wrong', body }] },
      pendingWith([openThread('th-wrong')]),
    )

    expect(error).toStrictEqual(new CommentReplyTooLong({ threadId: 'th-wrong', body, edits: [] }))
    expect(error.message).toBe(
      'The reply to th-wrong has 401 characters. Write at most 400. Put the details into the document with an edit.',
    )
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
    const { error } = await refusalOf({ replies: [] }, pendingWith([openThread('th-wrong')]))

    expect(error).toStrictEqual(new CommentRepliesAreEmpty())
  })

  it('completes no request for an answer that has no replies', async () => {
    const { rounds } = await refusalOf({ replies: [] }, pendingWith([openThread('th-wrong')]))

    expect(rounds).toStrictEqual([])
  })

  it.each([
    {
      answer: { draft: '# Not a reply' },
      problem: 'the answer carries no list of replies.',
    },
    { answer: 'a reply', problem: 'the answer is not a JSON object.' },
    { answer: { replies: ['th-wrong'] }, problem: 'reply 1 is not a JSON object.' },
    {
      answer: { replies: [{ threadId: 'th-wrong', body: 'Changed.', edits: 'all of it' }] },
      problem: 'the edits of reply 1 are not a list.',
    },
    ...[{ with: 'new words' }, { replace: '', with: 'new words' }, { replace: 'old words' }].map(
      (edit) => ({
        answer: { replies: [{ threadId: 'th-wrong', body: 'Changed.', edits: [edit] }] },
        problem:
          'an edit of reply 1 has to have "replace" with the words it changes, and "with" with the new words.',
      }),
    ),
    { answer: { replies: [{ body: 'Named.' }] }, problem: 'reply 1 names no thread.' },
    {
      answer: { replies: [{ threadId: 'th-wrong', body: '' }] },
      problem: 'reply 1 says nothing.',
    },
  ])('throws UnreadableCommentReplies that says $problem', async ({ answer, problem }) => {
    const { error } = await refusalOf(answer, pendingWith([openThread('th-wrong')]))

    expect(error).toStrictEqual(new UnreadableCommentReplies([problem]))
    expect(error.message).toBe(`The replies to the comments could not be read: ${problem}`)
  })
})
