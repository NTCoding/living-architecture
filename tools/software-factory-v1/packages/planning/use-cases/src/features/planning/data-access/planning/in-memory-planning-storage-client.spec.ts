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

function clientWithAnswersSentFor(slug: string): InMemoryPlanningStorageClient {
  return new InMemoryPlanningStorageClient({
    ...createCanonicalPlanningFixtures(),
    agentRequests: { [slug]: [{ job: 'answers-sent', stage: 'architecture' }] },
  })
}

describe('InMemoryPlanningStorageClient', () => {
  it('lists the epics of the canonical fixtures when it is given no epics', async () => {
    const records = await new InMemoryPlanningStorageClient().listEpicRecords()

    expect(records.length).toBeGreaterThanOrEqual(5)
  })

  it('returns null for an epic that does not exist', async () => {
    const client = new InMemoryPlanningStorageClient()

    expect(await client.getEpicRecord('missing-slug')).toBeNull()
  })

  it('returns the agent requests it was given for an epic', async () => {
    const client = clientWithAnswersSentFor('eclair-filters')

    expect((await client.getEpicRecord('eclair-filters'))?.agentRequests).toStrictEqual([
      { job: 'answers-sent', stage: 'architecture' },
    ])
  })

  it('returns no agent requests for an epic it was given none for', async () => {
    const client = clientWithAnswersSentFor('eclair-filters')

    expect((await client.getEpicRecord('software-factory-ux'))?.agentRequests).toStrictEqual([])
  })

  it('throws StorageDuplicateEpicError when it creates an epic that already exists', async () => {
    const client = new InMemoryPlanningStorageClient()
    const first = must((await client.listEpicRecords())[0], 'first record')

    await expect(client.saveEpicRecord(first, { kind: 'create-new' })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('throws StorageRevisionConflictError when the expected document revision is stale', async () => {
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
})
