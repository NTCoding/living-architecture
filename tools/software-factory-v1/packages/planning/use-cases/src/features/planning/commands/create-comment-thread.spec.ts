import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
} from '../../../index'

const COMMENT_ON_THE_PRD = {
  docType: 'prd',
  anchor: {
    quote: 'deterministic across CI',
    prefix: 'Keep cache ',
    suffix: ' runs.',
    headingPath: '## Cache',
  },
  body: 'Confirm cache key.',
} as const

async function setupEpic() {
  const epics = new EpicRepository(new InMemoryPlanningStorageClient())
  const created = await new CreateEpic(epics).execute({
    title: 'Role Cache Engine',
    summary: 'Speeds up incremental AST checks.',
    nowIso: '2026-11-29T10:00:00.000Z',
  })
  return { epics, epicSlug: created.epic.slug }
}

describe('CreateCommentThread', () => {
  it('creates an open comment thread', async () => {
    const { epics, epicSlug } = await setupEpic()

    const { thread } = await new CreateCommentThread(epics).execute({
      ...COMMENT_ON_THE_PRD,
      epicSlug,
      messageId: 'm-99',
      nowIso: '2026-11-29T10:02:00.000Z',
    })

    expect(thread.status).toBe('open')
  })

  it('uses the thread id it is given', async () => {
    const { epics, epicSlug } = await setupEpic()

    const { thread } = await new CreateCommentThread(epics).execute({
      ...COMMENT_ON_THE_PRD,
      epicSlug,
      threadId: 'T-99',
    })

    expect(thread.id).toBe('T-99')
  })

  it('gives the first thread of an epic the id T-01 when it is given no id', async () => {
    const { epics, epicSlug } = await setupEpic()

    const { thread } = await new CreateCommentThread(epics).execute({
      ...COMMENT_ON_THE_PRD,
      epicSlug,
    })

    expect(thread.id).toBe('T-01')
  })
})
