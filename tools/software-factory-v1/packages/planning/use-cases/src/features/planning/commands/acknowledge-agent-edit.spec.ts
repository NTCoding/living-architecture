import { describe, expect, it } from 'vitest'
import {
  AcknowledgeAgentEdit,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  RecordAgentEdit,
} from '../../../index'

describe('AcknowledgeAgentEdit', () => {
  it('marks a recorded agent edit notice as acknowledged', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const edit = await new RecordAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      kind: 'applied',
      summary: 'Documented cache key',
      noticeId: 'E-99',
      nowIso: '2026-11-29T10:06:00.000Z',
    })

    const acked = await new AcknowledgeAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      noticeId: edit.notice.id,
    })

    expect(acked.notice.acknowledged).toBe(true)
  })
})
