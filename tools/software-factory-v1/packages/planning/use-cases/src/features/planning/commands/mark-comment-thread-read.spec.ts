import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  MarkCommentThreadRead,
  ReplyToCommentThread,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    workspaceLoader: new EpicWorkspaceLoader(storage),
  }
}

describe('MarkCommentThreadRead', () => {
  it('stores the newest message id on the thread read mark', async () => {
    const { epics, workspaceLoader } = setupStack()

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
    await new ReplyToCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      author: 'agent',
      body: 'Key uses SHA-256.',
      messageId: 'm-100',
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    const marked = await new MarkCommentThreadRead(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })
    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: created.epic.slug,
    })

    expect(marked.thread.lastReadMessageId).toBe('m-100')
    expect(workspace.threads[0]?.lastReadMessageId).toBe('m-100')
  })

  it('leaves the stored read mark unchanged when already at the newest message', async () => {
    const { epics } = setupStack()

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
    await new MarkCommentThreadRead(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })

    const markedAgain = await new MarkCommentThreadRead(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })

    expect(markedAgain.thread.lastReadMessageId).toBe('m-99')
  })
})
