import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ReplyToCommentThread,
  ResolveCommentThread,
} from '../../../index'

async function setupThread() {
  const epics = new EpicRepository(new InMemoryPlanningStorageClient())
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
  return { epics, epicSlug: created.epic.slug }
}

describe('ReplyToCommentThread', () => {
  it('adds the reply after the messages of the thread', async () => {
    const { epics, epicSlug } = await setupThread()

    const replied = await new ReplyToCommentThread(epics).execute({
      epicSlug,
      threadId: 'T-99',
      author: 'agent',
      body: 'Key uses SHA-256.',
      messageId: 'm-100',
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    expect(replied.thread.messages.map((message) => message.id)).toStrictEqual(['m-99', 'm-100'])
  })

  it('stamps the reply with the time it is given', async () => {
    const { epics, epicSlug } = await setupThread()

    const replied = await new ReplyToCommentThread(epics).execute({
      epicSlug,
      threadId: 'T-99',
      author: 'agent',
      body: 'Key uses SHA-256.',
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    expect(replied.thread.messages.at(1)?.createdAt).toBe('2026-11-29T10:03:00.000Z')
  })

  it('stamps the reply with the current time when no time is given', async () => {
    const { epics, epicSlug } = await setupThread()

    const replied = await new ReplyToCommentThread(epics).execute({
      epicSlug,
      threadId: 'T-99',
      author: 'human',
      body: 'Follow-up',
    })

    expect(replied.thread.messages).toHaveLength(2)
    expect(replied.thread.messages.at(1)?.createdAt).toMatch(/Z$/)
  })

  it('opens a resolved thread again when the person writes in it', async () => {
    const { epics, epicSlug } = await setupThread()
    await new ResolveCommentThread(epics).execute({ epicSlug, threadId: 'T-99' })

    const replied = await new ReplyToCommentThread(epics).execute({
      epicSlug,
      threadId: 'T-99',
      author: 'human',
      body: 'One more thing.',
    })

    expect(replied.thread.status).toBe('open')
    expect(replied.thread.messages.at(-1)?.body).toBe('One more thing.')
  })
})
