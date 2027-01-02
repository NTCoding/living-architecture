import {
  CommentThreadNotFoundError,
  CommentThreadResolvedError,
  PassageNotReplaceableError,
} from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  AnswerCommentRound,
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  EpicRevisionConflictError,
  InMemoryPlanningStorageClient,
  ReplyToCommentThread,
  ResolveCommentThread,
  WritePlanningDocument,
  type AnswerCommentRoundInput,
  type AnswerCommentRoundResult,
} from '../../../index'

const EPIC_SLUG = 'role-cache-engine'
const COMMENT_RAISED = { job: 'comment-raised', stage: 'problem-definition' } as const

async function epicWithTwoComments(): Promise<EpicRepository> {
  const epics = new EpicRepository(new InMemoryPlanningStorageClient())
  await new CreateEpic(epics).execute({
    title: 'Role Cache Engine',
    summary: 'Speeds up incremental AST checks.',
    nowIso: '2026-11-29T10:00:00.000Z',
  })
  const comments = new CreateCommentThread(epics)
  const comment = {
    epicSlug: EPIC_SLUG,
    docType: 'problem-definition',
    anchor: { quote: 'Cache', prefix: '', suffix: '', headingPath: '## Cache' },
    body: 'Confirm the cache key.',
    nowIso: '2026-11-29T10:02:00.000Z',
  } as const
  await comments.execute({ ...comment, threadId: 'T-01' })
  await comments.execute({ ...comment, threadId: 'T-02' })
  return epics
}

async function epicWithCommentedDraft(): Promise<EpicRepository> {
  const epics = await epicWithTwoComments()
  const [problemDefinition] = (await epics.loadBySlug(EPIC_SLUG)).toDocumentSnapshots()
  await new WritePlanningDocument(epics).execute({
    epicSlug: EPIC_SLUG,
    docType: 'problem-definition',
    markdown: '# Cache\n\nThe key is a hash.\n',
    expectedRevision: String(problemDefinition?.revision),
    status: 'draft',
    nowIso: '2026-11-29T10:02:30.000Z',
  })
  return epics
}

async function problemDefinitionIn(epics: EpicRepository): Promise<string | undefined> {
  const documents = (await epics.loadBySlug(EPIC_SLUG)).toDocumentSnapshots()
  return documents.find((document) => document.docType === 'problem-definition')?.markdown
}

async function stateOf(epics: EpicRepository): Promise<AnswerCommentRoundInput['checkedAgainst']> {
  const epic = await epics.loadBySlug(EPIC_SLUG)
  return { documents: epic.toDocumentSnapshots(), threads: epic.toThreadSnapshots() }
}

async function answerRound(
  epics: EpicRepository,
  input: Omit<AnswerCommentRoundInput, 'checkedAgainst'>,
): Promise<AnswerCommentRoundResult> {
  const checkedAgainst = await stateOf(epics)
  return new AnswerCommentRound(epics).execute({ ...input, checkedAgainst })
}

describe('AnswerCommentRound', () => {
  it('saves nothing when the person wrote a comment after the replies were checked', async () => {
    const epics = await epicWithTwoComments()
    const checkedAgainst = await stateOf(epics)
    await new ReplyToCommentThread(epics).execute({
      epicSlug: EPIC_SLUG,
      threadId: 'T-01',
      body: 'I mean the key of the file.',
      author: 'human',
    })

    await expect(
      new AnswerCommentRound(epics).execute({
        epicSlug: EPIC_SLUG,
        checkedAgainst,
        replies: [{ threadId: 'T-01', body: 'It is a SHA-256.' }],
        servedRequests: [COMMENT_RAISED],
        nowIso: '2026-11-29T10:03:00.000Z',
      }),
    ).rejects.toThrow(EpicRevisionConflictError)

    expect((await epics.loadBySlug(EPIC_SLUG)).toAgentRequestSnapshots()).toContainEqual(
      COMMENT_RAISED,
    )
  })

  it('saves the change a reply makes in the document', async () => {
    const epics = await epicWithCommentedDraft()

    await answerRound(epics, {
      epicSlug: EPIC_SLUG,
      replies: [
        {
          threadId: 'T-01',
          body: 'Changed.',
          edits: [{ passage: 'a hash', replacement: 'a SHA-256' }],
        },
      ],
      servedRequests: [],
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    expect(await problemDefinitionIn(epics)).toContain('The key is a SHA-256.')
  })

  it('saves no reply when one of the changes fails', async () => {
    const epics = await epicWithCommentedDraft()

    await expect(
      answerRound(epics, {
        epicSlug: EPIC_SLUG,
        replies: [
          { threadId: 'T-01', body: 'It is a SHA-256.' },
          {
            threadId: 'T-02',
            body: 'Changed.',
            edits: [{ passage: 'not in the draft', replacement: 'anything' }],
          },
        ],
        servedRequests: [],
        nowIso: '2026-11-29T10:03:00.000Z',
      }),
    ).rejects.toThrow(PassageNotReplaceableError)

    const threads = (await epics.loadBySlug(EPIC_SLUG)).toThreadSnapshots()
    expect(threads.map((thread) => thread.messages.length)).toStrictEqual([1, 1])
  })

  it('saves every reply as the agent’s', async () => {
    const epics = await epicWithTwoComments()

    await answerRound(epics, {
      epicSlug: EPIC_SLUG,
      replies: [
        { threadId: 'T-01', body: 'It is a SHA-256.' },
        { threadId: 'T-02', body: 'Renamed.' },
      ],
      servedRequests: [],
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    const threads = (await epics.loadBySlug(EPIC_SLUG)).toThreadSnapshots()
    expect(threads.map((thread) => thread.messages.at(-1))).toMatchObject([
      { author: 'agent', body: 'It is a SHA-256.' },
      { author: 'agent', body: 'Renamed.' },
    ])
  })

  it('saves a comment that the agent wrote itself', async () => {
    const epics = await epicWithTwoComments()

    await answerRound(epics, {
      epicSlug: EPIC_SLUG,
      replies: [],
      comments: [
        {
          docType: 'problem-definition',
          anchor: { quote: 'a hash', prefix: '', suffix: '', headingPath: 'Cache' },
          body: 'The summary says something else.',
        },
      ],
      servedRequests: [],
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    const threads = (await epics.loadBySlug(EPIC_SLUG)).toThreadSnapshots()
    expect(threads.at(-1)).toMatchObject({
      id: 'T-03',
      messages: [{ author: 'agent', body: 'The summary says something else.' }],
    })
  })

  it('completes the requests the replies answer', async () => {
    const epics = await epicWithTwoComments()
    const epic = await epics.loadBySlug(EPIC_SLUG)
    epic.requestAgentWork(COMMENT_RAISED)
    await epics.save(epic)

    await answerRound(epics, {
      epicSlug: EPIC_SLUG,
      replies: [{ threadId: 'T-01', body: 'It is a SHA-256.' }],
      servedRequests: [COMMENT_RAISED],
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    expect((await epics.loadBySlug(EPIC_SLUG)).toAgentRequestSnapshots()).not.toContainEqual(
      COMMENT_RAISED,
    )
  })

  it('saves no reply when one of the threads is resolved', async () => {
    const epics = await epicWithTwoComments()
    await new ResolveCommentThread(epics).execute({ epicSlug: EPIC_SLUG, threadId: 'T-02' })

    await expect(
      answerRound(epics, {
        epicSlug: EPIC_SLUG,
        replies: [
          { threadId: 'T-01', body: 'It is a SHA-256.' },
          { threadId: 'T-02', body: 'Renamed.' },
        ],
        servedRequests: [],
        nowIso: '2026-11-29T10:03:00.000Z',
      }),
    ).rejects.toThrow(CommentThreadResolvedError)

    const threads = (await epics.loadBySlug(EPIC_SLUG)).toThreadSnapshots()
    expect(threads.map((thread) => thread.messages.length)).toStrictEqual([1, 1])
  })

  it('saves no reply when one of the threads does not exist', async () => {
    const epics = await epicWithTwoComments()

    await expect(
      answerRound(epics, {
        epicSlug: EPIC_SLUG,
        replies: [
          { threadId: 'T-01', body: 'It is a SHA-256.' },
          { threadId: 'T-99', body: 'Nowhere.' },
        ],
        servedRequests: [],
        nowIso: '2026-11-29T10:03:00.000Z',
      }),
    ).rejects.toThrow(CommentThreadNotFoundError)

    const threads = (await epics.loadBySlug(EPIC_SLUG)).toThreadSnapshots()
    expect(threads.map((thread) => thread.messages.length)).toStrictEqual([1, 1])
  })
})
