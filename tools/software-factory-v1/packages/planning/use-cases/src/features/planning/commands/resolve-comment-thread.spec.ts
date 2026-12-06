import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ResolveCommentThread,
} from '../../../index'

describe('ResolveCommentThread', () => {
  it('marks an open comment thread resolved', async () => {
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

    const resolved = await new ResolveCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })

    expect(resolved.thread.status).toBe('resolved')
  })
})
