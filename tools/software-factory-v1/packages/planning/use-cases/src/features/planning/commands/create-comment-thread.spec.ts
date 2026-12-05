import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
} from '../../../index'

describe('CreateCommentThread', () => {
  it('creates an open comment thread anchored to a document', async () => {
    const storage = new InMemoryPlanningStorageClient()
    const epics = new EpicRepository(storage)
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })

    const result = await new CreateCommentThread(epics).execute({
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

    expect(result.thread.id).toBe('T-99')
    expect(result.thread.status).toBe('open')
  })

  it('generates default thread identifier when omitted', async () => {
    const storage = new InMemoryPlanningStorageClient()
    const epics = new EpicRepository(storage)
    const created = await new CreateEpic(epics).execute({
      title: 'Zero Code',
      summary: 'Custom code.',
      slug: 'custom-slug',
      code: 'EP-88',
    })

    const result = await new CreateCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      anchor: { quote: 'Custom', prefix: '', suffix: '', headingPath: '# H' },
      body: 'Default ids thread',
    })

    expect(result.thread.id).toBe('T-01')
  })
})
