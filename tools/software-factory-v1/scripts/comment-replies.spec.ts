import type {
  CompleteAgentRequest,
  CompleteAgentRequestInput,
  ReplyToCommentThread,
  ReplyToCommentThreadInput,
} from '@software-factory/planning-use-cases'
import { describe, expect, it } from 'vitest'
import {
  AGENT_NOTIFIED,
  COMMENT_RAISED,
  openThread,
  pendingWith,
  PERSON_WROTE,
  resolvedThread,
  STAGE,
} from './__fixtures__/pending-comment-work'
import { commentThreadOf, EPIC_SLUG } from './agent-connect-fixtures'
import {
  CommentRepliesAreEmpty,
  CommentThreadIsNotOpen,
  CommentThreadNotInPrompt,
  UnreadableCommentReplies,
  writeCommentReplies,
  type CommentWorkPending,
  type CommentWorkPorts,
} from './comment-work'

const NOW_ISO = '2026-12-05T09:30:00.000Z'

const REPLIES_TO_AN_OPEN_THREAD_AND_A_RESOLVED_ONE = {
  replies: [
    { threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.' },
    { threadId: 'th-settled', body: 'Settled already.' },
  ],
}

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
  readonly ports: CommentWorkPorts
  readonly replies: readonly ReplyToCommentThreadInput[]
  readonly completed: readonly CompleteAgentRequestInput[]
}

function recordingCommands(): RecordingCommands {
  const replies: ReplyToCommentThreadInput[] = []
  const completed: CompleteAgentRequestInput[] = []
  const replyToCommentThread: Pick<ReplyToCommentThread, 'execute'> = {
    execute: async (input) => {
      replies.push(input)
      return { thread: commentThreadOf({ id: input.threadId, messages: [PERSON_WROTE] }) }
    },
  }
  const completeAgentRequest: Pick<CompleteAgentRequest, 'execute'> = {
    execute: async (input) => {
      completed.push(input)
      return { agentRequests: [] }
    },
  }
  return {
    ports: { nowIso: NOW_ISO, replyToCommentThread, completeAgentRequest },
    replies,
    completed,
  }
}

interface Refusal {
  readonly error: Error
  readonly commands: RecordingCommands
}

async function refusalOf(answer: unknown, pending: CommentWorkPending): Promise<Refusal> {
  const commands = recordingCommands()
  try {
    await writeCommentReplies({ pending, ports: commands.ports, answer })
  } catch (error) {
    if (error instanceof Error) {
      return { error, commands }
    }
  }
  throw new NothingWasRefused()
}

describe('writeCommentReplies', () => {
  it('writes every reply of the answer to its thread', async () => {
    const commands = recordingCommands()

    await writeCommentReplies({
      pending: pendingWith([openThread('th-wrong'), openThread('th-again')]),
      ports: commands.ports,
      answer: {
        replies: [
          { threadId: 'th-wrong', body: 'The sentence names the agent.' },
          { threadId: 'th-again', body: 'Rewritten, and the wait is now the agent’s.' },
        ],
      },
    })

    expect(commands.replies).toStrictEqual([
      {
        epicSlug: EPIC_SLUG,
        threadId: 'th-wrong',
        author: 'agent',
        body: 'The sentence names the agent.',
        nowIso: NOW_ISO,
      },
      {
        epicSlug: EPIC_SLUG,
        threadId: 'th-again',
        author: 'agent',
        body: 'Rewritten, and the wait is now the agent’s.',
        nowIso: NOW_ISO,
      },
    ])
  })

  it('completes every request of the person once the replies are written', async () => {
    const commands = recordingCommands()

    await writeCommentReplies({
      pending: pendingWith([openThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED]),
      ports: commands.ports,
      answer: { replies: [{ threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.' }] },
    })

    expect(commands.completed).toStrictEqual([
      { epicSlug: EPIC_SLUG, job: 'comment-raised', stage: STAGE },
      { epicSlug: EPIC_SLUG, job: 'agent-notified', stage: STAGE },
    ])
  })

  it('throws CommentThreadIsNotOpen for a reply to a resolved thread', async () => {
    const { error } = await refusalOf(
      REPLIES_TO_AN_OPEN_THREAD_AND_A_RESOLVED_ONE,
      pendingWith([openThread('th-wrong'), resolvedThread('th-settled')]),
    )

    expect(error).toStrictEqual(new CommentThreadIsNotOpen('th-settled'))
  })

  it('writes no reply at all when one of them answers a resolved thread', async () => {
    const { commands } = await refusalOf(
      REPLIES_TO_AN_OPEN_THREAD_AND_A_RESOLVED_ONE,
      pendingWith([openThread('th-wrong'), resolvedThread('th-settled')]),
    )

    expect(commands.replies).toStrictEqual([])
  })

  it('throws CommentThreadNotInPrompt for a reply to a thread the prompt never showed', async () => {
    const { error } = await refusalOf(
      REPLY_TO_ANOTHER_THREAD,
      pendingWith([openThread('th-wrong')]),
    )

    expect(error).toStrictEqual(new CommentThreadNotInPrompt('th-elsewhere'))
  })

  it('completes no request when it refuses a reply', async () => {
    const { commands } = await refusalOf(
      REPLY_TO_ANOTHER_THREAD,
      pendingWith([openThread('th-wrong')]),
    )

    expect(commands.completed).toStrictEqual([])
  })

  it('throws CommentRepliesAreEmpty for an answer that has no replies', async () => {
    const { error } = await refusalOf({ replies: [] }, pendingWith([openThread('th-wrong')]))

    expect(error).toStrictEqual(new CommentRepliesAreEmpty())
  })

  it('completes no request for an answer that has no replies', async () => {
    const { commands } = await refusalOf({ replies: [] }, pendingWith([openThread('th-wrong')]))

    expect(commands.completed).toStrictEqual([])
  })

  it.each([
    {
      answer: { draft: '# Not a reply' },
      problem: 'the answer carries no list of replies.',
    },
    { answer: 'a reply', problem: 'the answer is not a JSON object.' },
    { answer: { replies: ['th-wrong'] }, problem: 'reply 1 is not a JSON object.' },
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
