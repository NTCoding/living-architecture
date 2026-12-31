import { InvalidStageTransitionError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  TransitionEpicStage,
  WritePlanningDocument,
} from '../../../index'

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

describe('TransitionEpicStage', () => {
  it('makes the document of the stage an epic returns to a draft again', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const created = await new CreateEpic(epics).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const drafted = await new WritePlanningDocument(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\nWho: maintainers running two repositories.\n',
      expectedRevision: must(
        created.documents.find((document) => document.docType === 'problem-definition'),
        'the problem definition of a new epic',
      ).revision,
      status: 'draft',
      nowIso: '2026-11-29T10:06:30.000Z',
    })

    await new TransitionEpicStage(epics).execute({
      epicSlug: created.epic.slug,
      action: 'approve-draft',
      readRevision: drafted.document.revision,
      nowIso: '2026-11-29T10:07:00.000Z',
    })
    await new TransitionEpicStage(epics).execute({
      epicSlug: created.epic.slug,
      action: 'return-to-stage',
      targetStage: 'problem-definition',
      nowIso: '2026-11-29T10:08:00.000Z',
    })

    const reloaded = await epics.loadBySlug(created.epic.slug)
    expect(
      reloaded.toDocumentSnapshots().find((document) => document.docType === 'problem-definition')
        ?.status,
    ).toBe('draft')
  })

  it('marks a planning-complete epic shipped on the ship action', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const shipped = await new TransitionEpicStage(epics).execute({
      epicSlug: 'role-check-incremental-cache',
      action: 'ship',
    })

    expect(shipped.epic.archiveState).toBe('shipped')
  })

  it('throws InvalidStageTransitionError when return-to-stage has no target stage', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    await expect(
      new TransitionEpicStage(epics).execute({
        epicSlug: 'software-factory-ux',
        action: 'return-to-stage',
      }),
    ).rejects.toThrow(InvalidStageTransitionError)
  })
})
