import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  RecordAgentEdit,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    createEpic: new CreateEpic(new EpicRepository(storage)),
  }
}

describe('RecordAgentEdit', () => {
  it('links a proposal to the comment thread it was made in', async () => {
    const { epics, createEpic } = setupStack()
    const created = await createEpic.execute({
      title: 'Waiting On Me Queue',
      summary: 'A queue that names the one epic waiting on the maintainer.',
      nowIso: '2026-11-30T09:00:00.000Z',
    })

    const recorded = await new RecordAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'problem-definition',
      kind: 'proposed',
      summary: 'Proposed two other wordings for the first answer.',
      threadId: 'T-01',
      nowIso: '2026-11-30T09:10:00.000Z',
    })

    expect(recorded.notice.threadId).toBe('T-01')
  })

  it('links an edit to no comment thread when it is given none', async () => {
    const { epics, createEpic } = setupStack()
    const created = await createEpic.execute({
      title: 'Waiting On Me Queue',
      summary: 'A queue that names the one epic waiting on the maintainer.',
      nowIso: '2026-11-30T09:00:00.000Z',
    })

    const recorded = await new RecordAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'problem-definition',
      kind: 'applied',
      summary: 'Wrote the problem definition.',
      nowIso: '2026-11-30T09:10:00.000Z',
    })

    expect(recorded.notice.threadId).toBeUndefined()
  })

  it('gives the first edit of an epic the id E-01 when it is given no id', async () => {
    const { epics, createEpic } = setupStack()
    const created = await createEpic.execute({
      title: 'Waiting On Me Queue',
      summary: 'A queue.',
      nowIso: '2026-11-30T09:00:00.000Z',
    })

    const recorded = await new RecordAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      kind: 'proposed',
      summary: 'Default id notice',
    })

    expect(recorded.notice.id).toBe('E-01')
  })
})
