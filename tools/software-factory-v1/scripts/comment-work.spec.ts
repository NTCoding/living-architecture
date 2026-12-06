import { describe, expect, it } from 'vitest'
import {
  AGENT_REQUEST_JOBS,
  type AgentRequestSnapshot,
  type CommentThreadSnapshot,
  type PlanningStageQuestions,
  type ThreadStatus,
} from '@software-factory/planning-published-language'
import type {
  CompleteAgentRequest,
  CompleteAgentRequestInput,
  EpicWorkspaceQueryModel,
  ReplyToCommentThread,
  ReplyToCommentThreadInput,
} from '@software-factory/planning-use-cases'
import {
  commentWorkPromptOf,
  CommentRepliesAreEmpty,
  CommentThreadIsNotOpen,
  CommentThreadNotInPrompt,
  pendingCommentWorkOf,
  servedByCommentLoop,
  UnreadableCommentReplies,
  writeCommentReplies,
  type CommentWorkPending,
  type CommentWorkPorts,
} from './comment-work'
import { agentMessage, commentThreadOf, personMessage } from './agent-connect-fixtures'

const EPIC_SLUG = 'agent-connect-check'
const STAGE = 'problem-definition'
const QUOTE = 'Maintainers wait for a stage, and the agent writes it.'
const COMMENT_RAISED: AgentRequestSnapshot = { job: 'comment-raised', stage: STAGE }
const AGENT_NOTIFIED: AgentRequestSnapshot = { job: 'agent-notified', stage: STAGE }
const NOW_ISO = '2026-12-05T09:30:00.000Z'
const PERSON_WROTE = personMessage(
  'm-1',
  'It is the agent that waits, not the maintainer.',
  '2026-12-05T09:10:00.000Z',
)
const AGENT_WROTE = agentMessage(
  'm-2',
  'Then the sentence names the agent.',
  '2026-12-05T09:12:00.000Z',
)
const SECOND_PERSON_WROTE = personMessage(
  'm-3',
  'It still reads wrong.',
  '2026-12-05T09:14:00.000Z',
)

class NoCommentWork extends Error {
  constructor() {
    super('The epic waits on the agent for a comment, and no comment work was read from it.')
    this.name = 'NoCommentWork'
  }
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

interface WorkspaceSeed {
  readonly agentRequests: readonly AgentRequestSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly questions?: readonly PlanningStageQuestions[]
}

function workspaceOf(seed: WorkspaceSeed): EpicWorkspaceQueryModel {
  return {
    epic: {
      slug: EPIC_SLUG,
      code: 'EP-1',
      title: 'Agent Connect Check',
      summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
      stage: STAGE,
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-12-05T09:00:00.000Z',
    },
    stageRail: [],
    documents: [],
    threads: seed.threads,
    agentEdits: [],
    questions: seed.questions ?? [],
    agentRequests: seed.agentRequests,
  }
}

function pendingWorkFor(seed: WorkspaceSeed): CommentWorkPending {
  const pending = pendingCommentWorkOf({ epicSlug: EPIC_SLUG, workspace: workspaceOf(seed) })
  if (pending === undefined) {
    throw new NoCommentWork()
  }
  return pending
}

function quietThread(id: string, overrides: { readonly status?: ThreadStatus } = {}) {
  return commentThreadOf({
    id,
    messages: [PERSON_WROTE],
    ...(overrides.status === undefined ? {} : { status: overrides.status }),
  })
}

function pendingWith(
  threads: readonly CommentThreadSnapshot[],
  agentRequests: readonly AgentRequestSnapshot[] = [COMMENT_RAISED],
): CommentWorkPending {
  return pendingWorkFor({ agentRequests, threads })
}

async function refusalOf(answer: unknown, pending: CommentWorkPending): Promise<Error> {
  const commands = recordingCommands()
  try {
    await writeCommentReplies({ pending, ports: commands.ports, answer })
  } catch (error) {
    if (!(error instanceof Error)) {
      throw new NothingWasRefused()
    }
    return error
  }
  throw new NothingWasRefused()
}

describe('servedByCommentLoop', () => {
  it('serves the jobs the person raises to get the agent’s attention, and leaves a stage’s own moves to the stage loop', () => {
    expect(AGENT_REQUEST_JOBS.filter(servedByCommentLoop)).toStrictEqual([
      'comment-raised',
      'agent-notified',
    ])
  })
})

describe('pendingCommentWorkOf', () => {
  it('finds work when the epic holds a comment request and an open thread', () => {
    expect(
      pendingCommentWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: workspaceOf({
          agentRequests: [COMMENT_RAISED],
          threads: [commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE] })],
        }),
      }),
    ).toStrictEqual({
      working: {
        epicSlug: EPIC_SLUG,
        title: 'Agent Connect Check',
        summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
        stage: STAGE,
      },
      threads: [commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE] })],
      requests: [COMMENT_RAISED],
    })
  })

  it('finds work when the person pressed the sync control and a thread is still open', () => {
    expect(pendingWith([quietThread('th-wrong')], [AGENT_NOTIFIED]).requests).toStrictEqual([
      AGENT_NOTIFIED,
    ])
  })

  it('finds no work while no request the person raised is outstanding', () => {
    expect(
      pendingCommentWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: workspaceOf({
          agentRequests: [],
          threads: [commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE] })],
        }),
      }),
    ).toBeUndefined()
  })

  it('finds no work while every thread on the epic is resolved', () => {
    expect(
      pendingCommentWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: workspaceOf({
          agentRequests: [COMMENT_RAISED],
          threads: [
            commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE], status: 'resolved' }),
          ],
        }),
      }),
    ).toBeUndefined()
  })

  it('finds no work while the only requests outstanding are a stage’s own moves', () => {
    expect(
      pendingCommentWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: workspaceOf({
          agentRequests: [
            { job: 'stage-moved', stage: STAGE },
            { job: 'answers-sent', stage: STAGE },
          ],
          threads: [commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE] })],
        }),
      }),
    ).toBeUndefined()
  })

  it('serves every request the person raised in one round, in the order the epic holds them', () => {
    expect(
      pendingWith([quietThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED]).requests,
    ).toStrictEqual([COMMENT_RAISED, AGENT_NOTIFIED])
  })
})

describe('commentWorkPromptOf', () => {
  it('names the epic, its stage, the passage each open thread quotes and every message in it', () => {
    expect(
      commentWorkPromptOf(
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
        `> ${QUOTE}`,
        '- human (2026-12-05T09:10:00.000Z): It is the agent that waits, not the maintainer.',
        '- agent (2026-12-05T09:12:00.000Z): Then the sentence names the agent.',
        '- human (2026-12-05T09:14:00.000Z): It still reads wrong.',
        'The person wrote last in this thread, so it waits on your reply.',
        '',
        'Answer with JSON only, in the shape {"replies":[{"threadId":"<the id of a thread above>","body":"<what you answer>"}]}.',
        'Reply to each thread above that waits on you, and to no thread that is not named above. The answer carries your replies and nothing else: the documents themselves are the person’s to change.',
      ].join('\n'),
    )
  })

  it('leaves a resolved thread out of the prompt', () => {
    const pending = pendingWith([
      quietThread('th-wrong'),
      quietThread('th-settled', { status: 'resolved' }),
    ])

    expect(commentWorkPromptOf(pending)).not.toContain('th-settled')
  })

  it('quotes a passage over several lines as a quote over several lines', () => {
    const pending = pendingWith([
      commentThreadOf({
        id: 'th-two-lines',
        quote: 'Maintainers wait.\nNothing says what to write next.',
        messages: [PERSON_WROTE],
      }),
    ])

    expect(commentWorkPromptOf(pending)).toContain(
      '> Maintainers wait.\n> Nothing says what to write next.',
    )
  })

  it('says so when the document changed after the passage was quoted', () => {
    const pending = pendingWith([
      commentThreadOf({ id: 'th-wrong', messages: [PERSON_WROTE], anchorState: 'detached' }),
    ])

    expect(commentWorkPromptOf(pending)).toContain(
      'The document has changed since this passage was quoted, so those words are no longer in it.',
    )
  })

  it('says nothing about the person waiting when the agent wrote last', () => {
    const pending = pendingWith([
      commentThreadOf({ id: 'th-quiet', messages: [PERSON_WROTE, AGENT_WROTE] }),
    ])

    expect(commentWorkPromptOf(pending)).not.toContain('waits on your reply')
  })
})

describe('writeCommentReplies', () => {
  it('writes one reply per answer beside its thread, as the agent wrote it', async () => {
    const pending = pendingWith([
      quietThread('th-wrong'),
      commentThreadOf({ id: 'th-again', messages: [SECOND_PERSON_WROTE] }),
    ])
    const commands = recordingCommands()

    await writeCommentReplies({
      pending,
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

  it('completes every request the round served, once the replies are written', async () => {
    const pending = pendingWith([quietThread('th-wrong')], [COMMENT_RAISED, AGENT_NOTIFIED])
    const commands = recordingCommands()

    await writeCommentReplies({
      pending,
      ports: commands.ports,
      answer: { replies: [{ threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.' }] },
    })

    expect(commands.completed).toStrictEqual([
      { epicSlug: EPIC_SLUG, job: 'comment-raised', stage: STAGE },
      { epicSlug: EPIC_SLUG, job: 'agent-notified', stage: STAGE },
    ])
  })

  it('refuses a reply to a resolved thread, writing nothing at all', async () => {
    const pending = pendingWith([
      quietThread('th-wrong'),
      quietThread('th-settled', { status: 'resolved' }),
    ])
    const commands = recordingCommands()
    const answer = {
      replies: [
        { threadId: 'th-wrong', body: 'Named, and it is the agent’s wait.' },
        { threadId: 'th-settled', body: 'Settled already.' },
      ],
    }

    expect(await refusalOf(answer, pending)).toStrictEqual(new CommentThreadIsNotOpen('th-settled'))
    expect(commands.replies).toStrictEqual([])
  })

  it('completes no request when a reply is refused', async () => {
    const pending = pendingWith([quietThread('th-wrong')])
    const commands = recordingCommands()

    await refusalOf(
      { replies: [{ threadId: 'th-elsewhere', body: 'About something else.' }] },
      pending,
    )

    expect(commands.completed).toStrictEqual([])
  })

  it('refuses a reply to a thread the prompt never showed', async () => {
    const pending = pendingWith([quietThread('th-wrong')])

    expect(
      await refusalOf({ replies: [{ threadId: 'th-elsewhere', body: 'Elsewhere.' }] }, pending),
    ).toStrictEqual(new CommentThreadNotInPrompt('th-elsewhere'))
  })

  it('refuses an answer that replies to nothing, completing no request', async () => {
    const pending = pendingWith([quietThread('th-wrong')])

    expect(await refusalOf({ replies: [] }, pending)).toStrictEqual(new CommentRepliesAreEmpty())
  })

  it('refuses an answer that carries no reply list', async () => {
    const pending = pendingWith([quietThread('th-wrong')])

    expect((await refusalOf({ draft: '# Not a reply' }, pending)).message).toBe(
      'The replies to the comments could not be read: the answer carries no list of replies.',
    )
    expect((await refusalOf('a reply', pending)).message).toBe(
      'The replies to the comments could not be read: the answer is not a JSON object.',
    )
  })

  it('names the reply that is no reply, so the agent rewrites that one', async () => {
    const pending = pendingWith([quietThread('th-wrong')])

    expect(await refusalOf({ replies: ['th-wrong'] }, pending)).toStrictEqual(
      new UnreadableCommentReplies(['reply 1 is not a JSON object.']),
    )
    expect(await refusalOf({ replies: [{ body: 'Named.' }] }, pending)).toStrictEqual(
      new UnreadableCommentReplies(['reply 1 names no thread.']),
    )
    expect(
      await refusalOf({ replies: [{ threadId: 'th-wrong', body: '' }] }, pending),
    ).toStrictEqual(new UnreadableCommentReplies(['reply 1 says nothing.']))
  })
})
