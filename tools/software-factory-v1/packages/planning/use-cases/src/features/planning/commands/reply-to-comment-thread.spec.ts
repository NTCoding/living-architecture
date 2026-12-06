import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ReplyToCommentThread,
} from '../../../index'

describe('ReplyToCommentThread', () => {
  it('appends a reply message using an explicit timestamp', async () => {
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

    const replied = await new ReplyToCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      author: 'agent',
      body: 'Key uses SHA-256.',
      messageId: 'm-100',
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    expect(replied.thread.messages).toHaveLength(2)
    expect(replied.thread.messages[1]?.id).toBe('m-100')
  })

  it('defaults the reply timestamp when nowIso is omitted', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const created = await new CreateEpic(epics).execute({
      title: 'Zero Code',
      summary: 'Custom code.',
      slug: 'custom-slug',
      code: 'EP-88',
    })
    const createdThread = await new CreateCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      anchor: { quote: 'Custom', prefix: '', suffix: '', headingPath: '# H' },
      body: 'Default ids thread',
    })

    const replied = await new ReplyToCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      author: 'human',
      body: 'Follow-up',
    })

    expect(replied.thread.messages).toHaveLength(2)
  })
})
