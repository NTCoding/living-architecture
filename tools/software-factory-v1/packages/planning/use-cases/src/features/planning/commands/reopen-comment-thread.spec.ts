import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ReopenCommentThread,
  ResolveCommentThread,
} from '../../../index'

describe('ReopenCommentThread', () => {
  it('reopens a resolved comment thread', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const createdThread = await new CreateCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      anchor: {
        quote: 'deterministic across CI',
        prefix: 'Keep cache ',
        suffix: ' runs.',
        headingPath: '## Cache',
      },
      body: 'Confirm cache key.',
      threadId: 'T-99',
      messageId: 'm-99',
      nowIso: '2026-11-29T10:02:00.000Z',
    })
    await new ResolveCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      nowIso: '2026-11-29T10:04:00.000Z',
    })

    const reopened = await new ReopenCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })

    expect(reopened.thread.status).toBe('open')
  })
})
