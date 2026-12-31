import { CommentThreadNotFoundError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  AnswerCommentRound,
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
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

describe('AnswerCommentRound', () => {
  it('saves every reply as the agent’s', async () => {
    const epics = await epicWithTwoComments()

    await new AnswerCommentRound(epics).execute({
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

  it('completes the requests the replies answer', async () => {
    const epics = await epicWithTwoComments()
    const epic = await epics.loadBySlug(EPIC_SLUG)
    epic.requestAgentWork(COMMENT_RAISED)
    await epics.save(epic)

    await new AnswerCommentRound(epics).execute({
      epicSlug: EPIC_SLUG,
      replies: [{ threadId: 'T-01', body: 'It is a SHA-256.' }],
      servedRequests: [COMMENT_RAISED],
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    expect((await epics.loadBySlug(EPIC_SLUG)).toAgentRequestSnapshots()).not.toContainEqual(
      COMMENT_RAISED,
    )
  })

  it('saves no reply when one of the threads does not exist', async () => {
    const epics = await epicWithTwoComments()

    await expect(
      new AnswerCommentRound(epics).execute({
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
