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

async function setupThread() {
  const { epics, workspaceLoader } = setupStack()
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
  return { epics, workspaceLoader, epicSlug: created.epic.slug }
}

async function setupThreadWithAReply() {
  const stack = await setupThread()
  await new ReplyToCommentThread(stack.epics).execute({
    epicSlug: stack.epicSlug,
    threadId: 'T-99',
    author: 'agent',
    body: 'Key uses SHA-256.',
    messageId: 'm-100',
    nowIso: '2026-11-29T10:03:00.000Z',
  })
  return stack
}

describe('MarkCommentThreadRead', () => {
  it('returns the thread with its newest message as the read mark', async () => {
    const { epics, epicSlug } = await setupThreadWithAReply()

    const marked = await new MarkCommentThreadRead(epics).execute({ epicSlug, threadId: 'T-99' })

    expect(marked.thread.lastReadMessageId).toBe('m-100')
  })

  it('stores the newest message of the thread as its read mark', async () => {
    const { epics, workspaceLoader, epicSlug } = await setupThreadWithAReply()

    await new MarkCommentThreadRead(epics).execute({ epicSlug, threadId: 'T-99' })

    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({ epicSlug })
    expect(workspace.threads[0]?.lastReadMessageId).toBe('m-100')
  })

  it('leaves a read mark that is already at the newest message unchanged', async () => {
    const { epics, epicSlug } = await setupThread()
    await new MarkCommentThreadRead(epics).execute({ epicSlug, threadId: 'T-99' })

    const markedAgain = await new MarkCommentThreadRead(epics).execute({
      epicSlug,
      threadId: 'T-99',
    })

    expect(markedAgain.thread.lastReadMessageId).toBe('m-99')
  })
})
