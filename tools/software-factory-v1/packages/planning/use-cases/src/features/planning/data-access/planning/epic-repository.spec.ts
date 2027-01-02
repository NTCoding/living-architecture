import { Epic } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  EpicCodeTakenError,
  EpicNotFoundError,
  EpicRepository,
  EpicRevisionConflictError,
  InMemoryPlanningStorageClient,
  type PlanningStorageClient,
} from '../../../../index'

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

describe('EpicRepository', () => {
  it('throws EpicNotFoundError when it loads an epic that does not exist', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    await expect(epics.loadBySlug('missing-epic')).rejects.toThrow(EpicNotFoundError)
  })

  it('throws EpicRevisionConflictError when a document changed after the epic was loaded', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const concurrentA = await epics.loadBySlug('software-factory-ux')
    const concurrentB = await epics.loadBySlug('software-factory-ux')
    const initialRev = must(
      concurrentA.toDocumentSnapshots().find((doc) => doc.docType === 'prd'),
      'initial prd',
    ).revision

    concurrentA.writeDocument({
      docType: 'prd',
      markdown: '# Writer A wins',
      expectedRevision: initialRev,
      nowIso: '2026-11-29T10:10:00.000Z',
    })
    await epics.save(concurrentA)

    concurrentB.writeDocument({
      docType: 'prd',
      markdown: '# Writer B stale',
      expectedRevision: initialRev,
      nowIso: '2026-11-29T10:11:00.000Z',
    })

    await expect(epics.save(concurrentB)).rejects.toThrow(EpicRevisionConflictError)
  })

  it('throws EpicRevisionConflictError when a comment thread changed after the epic was loaded', async () => {
    const repository = new EpicRepository(new InMemoryPlanningStorageClient())
    const epicA = await repository.loadBySlug('software-factory-ux')
    const epicB = await repository.loadBySlug('software-factory-ux')

    epicA.resolveCommentThread({
      threadId: 'T-01',
      nowIso: '2026-12-01T10:00:00.000Z',
    })
    await repository.save(epicA)

    epicB.addCommentThread({
      docType: 'prd',
      anchor: {
        quote: 'Living CAD',
        prefix: '',
        suffix: '',
        headingPath: '2. Product Decision',
      },
      author: 'human',
      body: 'Concurrent comment',
      threadId: 'T-CONCURRENT',
      messageId: 'm-concurrent',
      nowIso: '2026-12-01T10:00:05.000Z',
    })

    await expect(repository.save(epicB)).rejects.toThrow(EpicRevisionConflictError)
  })

  it('rethrows a storage failure when it saves a new epic', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const loaded = await epics.loadBySlug('software-factory-ux')
    const failingStorage: PlanningStorageClient = {
      listEpicRecords: () => Promise.resolve([]),
      getEpicRecord: () => Promise.resolve(null),
      saveEpicRecord: () => Promise.reject(new RangeError('Disk IO failure')),
    }

    await expect(new EpicRepository(failingStorage).saveNew(loaded)).rejects.toThrow(RangeError)
  })

  it('rethrows a storage failure when it saves a changed epic', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const loaded = await epics.loadBySlug('software-factory-ux')
    const failingStorage: PlanningStorageClient = {
      listEpicRecords: () => Promise.resolve([]),
      getEpicRecord: () => Promise.resolve(null),
      saveEpicRecord: () => Promise.reject(new RangeError('Disk IO failure')),
    }

    await expect(new EpicRepository(failingStorage).save(loaded)).rejects.toThrow(RangeError)
  })

  it('throws EpicCodeTakenError when a new epic has the code of another epic', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    const existing = await epics.loadBySlug('software-factory-ux')
    const clashing = Epic.createNew({
      slug: 'another-epic',
      code: existing.toSnapshot().code,
      title: 'Another epic',
      summary: 'Has the code of an epic that exists.',
      nowIso: '2026-11-29T10:10:00.000Z',
    })

    await expect(epics.saveNew(clashing)).rejects.toThrow(EpicCodeTakenError)
  })

  it('throws EpicNotFoundError when saving an epic that was deleted after it was read', async () => {
    const loaded = await new EpicRepository(new InMemoryPlanningStorageClient()).loadBySlug(
      'software-factory-ux',
    )
    const emptied = new EpicRepository(
      new InMemoryPlanningStorageClient({
        epics: [],
        documents: [],
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: {},
      }),
    )

    await expect(emptied.save(loaded)).rejects.toThrow(EpicNotFoundError)
  })
})
