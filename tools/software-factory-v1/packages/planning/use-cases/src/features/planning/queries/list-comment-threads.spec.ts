import { describe, expect, it } from 'vitest'
import {
  CommentThreadListLoader,
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ListCommentThreads,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    threadLoader: new CommentThreadListLoader(storage),
  }
}

describe('ListCommentThreads', () => {
  it('filters comment threads by epicSlug, docType, status', async () => {
    const { epics, threadLoader } = setupStack()
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    await new CreateCommentThread(epics).execute({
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

    const listedThreads = await new ListCommentThreads(threadLoader).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      status: 'open',
    })

    expect(listedThreads.threads).toHaveLength(1)
  })

  it('lists all seeded comment threads across epics when no filter is supplied', async () => {
    const { threadLoader } = setupStack()

    const allThreads = await new ListCommentThreads(threadLoader).execute({})

    expect(allThreads.threads.length).toBeGreaterThanOrEqual(2)
  })
})
