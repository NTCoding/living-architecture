import { describe, expect, it } from 'vitest'
import { createCanonicalPlanningFixtures } from './canonical-planning-fixtures'
import { InMemoryPlanningStorageClient } from './in-memory-planning-storage-client'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageRevisionConflictError,
} from './planning-storage-client'

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new RangeError(`Missing test fixture: ${label}`)
  }
  return value
}

describe('InMemoryPlanningStorageClient', () => {
  it('lists canonical fixture records by default returning null for missing slugs', async () => {
    const client = new InMemoryPlanningStorageClient()
    const records = await client.listEpicRecords()

    expect(records.length).toBeGreaterThanOrEqual(5)
    expect(await client.getEpicRecord('missing-slug')).toBeNull()
  })

  it('throws StorageDuplicateEpicError when creating an already existing epic record', async () => {
    const client = new InMemoryPlanningStorageClient()
    const first = must((await client.listEpicRecords())[0], 'first record')

    await expect(client.saveEpicRecord(first, { kind: 'create-new' })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('throws StorageRevisionConflictError when saving with stale document revision', async () => {
    const client = new InMemoryPlanningStorageClient()
    const first = must((await client.listEpicRecords())[0], 'first record')
    const doc = must(first.documents[0], 'first doc')

    await expect(
      client.saveEpicRecord(first, {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map([[doc.docType, 'wrong-revision']]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
  })

  it('exposes seeded agent requests keyed by epic slug', async () => {
    const seed = createCanonicalPlanningFixtures()
    const client = new InMemoryPlanningStorageClient({
      ...seed,
      agentRequests: {
        'eclair-filters': [{ job: 'answers-sent', stage: 'architecture' }],
      },
    })

    expect((await client.getEpicRecord('eclair-filters'))?.agentRequests).toStrictEqual([
      { job: 'answers-sent', stage: 'architecture' },
    ])
    expect((await client.getEpicRecord('software-factory-ux'))?.agentRequests).toStrictEqual([])
  })
})
