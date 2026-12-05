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
  it('records the proposal against the thread that carries it', async () => {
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

  it('records a change the agent made itself with no thread to retire', async () => {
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

  it('defaults notice identifier with timestamp when omitted', async () => {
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
