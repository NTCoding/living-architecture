import { describe, expect, it } from 'vitest'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ReopenCommentThread,
  ResolveCommentThread,
} from '../../../index'

const EPIC_SLUG = 'role-cache-engine'
const COMMENT_RAISED = { job: 'comment-raised', stage: 'problem-definition' } as const

async function epicWithResolvedCommentOf(author: 'human' | 'agent'): Promise<EpicRepository> {
  const epics = new EpicRepository(new InMemoryPlanningStorageClient())
  await new CreateEpic(epics).execute({
    title: 'Role Cache Engine',
    summary: 'Speeds up incremental AST checks.',
    nowIso: '2026-11-29T10:00:00.000Z',
  })
  await new CreateCommentThread(epics).execute({
    epicSlug: EPIC_SLUG,
    docType: 'prd',
    anchor: {
      quote: 'deterministic across CI',
      prefix: 'Keep cache ',
      suffix: ' runs.',
      headingPath: '## Cache',
    },
    body: 'Confirm cache key.',
    author,
    threadId: 'T-99',
    messageId: 'm-99',
    nowIso: '2026-11-29T10:02:00.000Z',
  })
  await new ResolveCommentThread(epics).execute({
    epicSlug: EPIC_SLUG,
    threadId: 'T-99',
    nowIso: '2026-11-29T10:04:00.000Z',
  })
  if (author === 'human') {
    await new CompleteAgentRequest(epics).execute({ epicSlug: EPIC_SLUG, ...COMMENT_RAISED })
  }
  return epics
}

async function commentRequestsIn(epics: EpicRepository): Promise<number> {
  const requests = (await epics.loadBySlug(EPIC_SLUG)).toAgentRequestSnapshots()
  return requests.filter(({ job }) => job === 'comment-raised').length
}

describe('ReopenCommentThread', () => {
  it('opens a resolved comment again', async () => {
    const epics = await epicWithResolvedCommentOf('human')

    const reopened = await new ReopenCommentThread(epics).execute({
      epicSlug: EPIC_SLUG,
      threadId: 'T-99',
    })

    expect(reopened.thread.status).toBe('open')
  })

  it.each([
    { author: 'human', requests: 1 },
    { author: 'agent', requests: 0 },
  ] as const)(
    'makes $requests requests for a reply when the $author wrote last',
    async ({ author, requests }) => {
      const epics = await epicWithResolvedCommentOf(author)

      await new ReopenCommentThread(epics).execute({ epicSlug: EPIC_SLUG, threadId: 'T-99' })

      expect(await commentRequestsIn(epics)).toBe(requests)
    },
  )
})
